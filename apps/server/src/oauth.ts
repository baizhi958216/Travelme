import type { UserPublic } from '@travelme/shared'
import { Buffer } from 'node:buffer'
import crypto from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { sign, verify } from 'hono/jwt'
import { hashPassword, pickAvatarColor, signUserToken } from './auth.js'
import { db } from './db/index.js'
import { oauthAccounts, users } from './db/schema.js'

export type OAuthProvider = 'github' | 'google' | 'apple'

const JWT_SECRET = process.env.JWT_SECRET || 'travelme-dev-secret-change-in-production'

export function getProviderAvailability(): Record<OAuthProvider, boolean> {
  return {
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    apple: Boolean(
      process.env.APPLE_CLIENT_ID
      && process.env.APPLE_TEAM_ID
      && process.env.APPLE_KEY_ID
      && process.env.APPLE_PRIVATE_KEY,
    ),
  }
}

export function getCallbackUrl(provider: OAuthProvider, originFallback: string): string {
  const base = (process.env.APP_PUBLIC_URL || originFallback).replace(/\/$/, '')
  return `${base}/api/auth/oauth/${provider}/callback`
}

export async function createOAuthState(provider: OAuthProvider, redirect: string): Promise<string> {
  return sign(
    {
      provider,
      redirect,
      nonce: crypto.randomBytes(8).toString('hex'),
      exp: Math.floor(Date.now() / 1000) + 600, // 10 minutes
    },
    JWT_SECRET,
  )
}

export async function verifyOAuthState(state: string): Promise<{ provider: OAuthProvider, redirect: string } | null> {
  try {
    const payload = await verify(state, JWT_SECRET, 'HS256')
    if (typeof payload.provider !== 'string' || typeof payload.redirect !== 'string')
      return null
    return {
      provider: payload.provider as OAuthProvider,
      redirect: payload.redirect,
    }
  }
  catch {
    return null
  }
}

export function buildAuthorizeUrl(provider: OAuthProvider, state: string, callbackUrl: string): string {
  if (provider === 'github') {
    const params = new URLSearchParams({
      client_id: process.env.GITHUB_CLIENT_ID || '',
      redirect_uri: callbackUrl,
      scope: 'read:user user:email',
      state,
    })
    return `https://github.com/login/oauth/authorize?${params.toString()}`
  }

  if (provider === 'google') {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    })
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  }

  // Apple Sign In (uses form_post for callback)
  const params = new URLSearchParams({
    client_id: process.env.APPLE_CLIENT_ID || '',
    redirect_uri: callbackUrl,
    response_type: 'code',
    response_mode: 'form_post',
    scope: 'name email',
    state,
  })
  return `https://appleid.apple.com/auth/authorize?${params.toString()}`
}

function generateAppleClientSecret(): string {
  const privateKey = (process.env.APPLE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
  const now = Math.floor(Date.now() / 1000)
  const header = Buffer.from(JSON.stringify({
    alg: 'ES256',
    kid: process.env.APPLE_KEY_ID,
  })).toString('base64url')

  const payload = Buffer.from(JSON.stringify({
    iss: process.env.APPLE_TEAM_ID,
    iat: now,
    exp: now + 60 * 5,
    aud: 'https://appleid.apple.com',
    sub: process.env.APPLE_CLIENT_ID,
  })).toString('base64url')

  const signingInput = `${header}.${payload}`
  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url')

  return `${signingInput}.${signature}`
}

export async function exchangeGithubCode(code: string, callbackUrl: string): Promise<{ providerUserId: string, email: string, name: string }> {
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: callbackUrl,
    }),
  })
  const tokenData = await tokenRes.json() as { access_token?: string, error_description?: string }
  if (!tokenData.access_token)
    throw new Error(tokenData.error_description || 'GitHub 授权失败')

  const headers = {
    'Authorization': `Bearer ${tokenData.access_token}`,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'TravelMe',
  }

  const userRes = await fetch('https://api.github.com/user', { headers })
  const profile = await userRes.json() as { id?: number, login?: string, name?: string, email?: string | null }
  if (!profile.id)
    throw new Error('无法获取 GitHub 用户信息')

  let email = profile.email || ''
  if (!email) {
    const emailsRes = await fetch('https://api.github.com/user/emails', { headers })
    if (emailsRes.ok) {
      const list = await emailsRes.json() as Array<{ email: string, primary: boolean, verified: boolean }>
      const primary = list.find(e => e.primary && e.verified) || list.find(e => e.verified) || list[0]
      email = primary?.email || ''
    }
  }

  return {
    providerUserId: String(profile.id),
    email: (email || `github_${profile.id}@users.travelme.local`).toLowerCase(),
    name: profile.name || profile.login || 'GitHub 用户',
  }
}

export async function exchangeGoogleCode(code: string, callbackUrl: string): Promise<{ providerUserId: string, email: string, name: string }> {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      code,
      redirect_uri: callbackUrl,
      grant_type: 'authorization_code',
    }),
  })
  const tokenData = await tokenRes.json() as { access_token?: string, error_description?: string }
  if (!tokenData.access_token)
    throw new Error(tokenData.error_description || 'Google 授权失败')

  const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  })
  const profile = await userRes.json() as { id?: string, email?: string, name?: string }
  if (!profile.id)
    throw new Error('无法获取 Google 用户信息')

  return {
    providerUserId: profile.id,
    email: (profile.email || `google_${profile.id}@users.travelme.local`).toLowerCase(),
    name: profile.name || profile.email?.split('@')[0] || 'Google 用户',
  }
}

export async function exchangeAppleCode(
  code: string,
  callbackUrl: string,
  rawUserJson?: string,
): Promise<{ providerUserId: string, email: string, name: string }> {
  const clientSecret = generateAppleClientSecret()
  const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.APPLE_CLIENT_ID || '',
      client_secret: clientSecret,
      code,
      redirect_uri: callbackUrl,
      grant_type: 'authorization_code',
    }),
  })
  const tokenData = await tokenRes.json() as { id_token?: string, error?: string }
  if (!tokenData.id_token)
    throw new Error(tokenData.error || 'Apple 授权失败')

  const payloadSegment = tokenData.id_token.split('.')[1]
  if (!payloadSegment)
    throw new Error('Apple 令牌格式无效')
  const idClaims = JSON.parse(Buffer.from(payloadSegment, 'base64url').toString('utf8')) as {
    sub?: string
    email?: string
  }
  if (!idClaims.sub)
    throw new Error('无法获取 Apple 用户标识')

  let name = ''
  if (rawUserJson) {
    try {
      const parsed = JSON.parse(rawUserJson) as { name?: { firstName?: string, lastName?: string } }
      name = [parsed.name?.firstName, parsed.name?.lastName].filter(Boolean).join(' ').trim()
    }
    catch {
      // ignore
    }
  }

  const email = (idClaims.email || `apple_${idClaims.sub}@users.travelme.local`).toLowerCase()
  return {
    providerUserId: idClaims.sub,
    email,
    name: name || email.split('@')[0] || 'Apple 用户',
  }
}

export async function upsertOAuthUser(
  provider: OAuthProvider,
  profile: { providerUserId: string, email: string, name: string },
): Promise<{ token: string, user: UserPublic }> {
  // 1. Check existing OAuth link
  const [linked] = await db
    .select({
      user: {
        id: users.id,
        email: users.email,
        name: users.name,
        avatarColor: users.avatarColor,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(oauthAccounts)
    .innerJoin(users, eq(oauthAccounts.userId, users.id))
    .where(and(eq(oauthAccounts.provider, provider), eq(oauthAccounts.providerUserId, profile.providerUserId)))
    .limit(1)

  if (linked) {
    const token = await signUserToken(linked.user)
    return { token, user: linked.user }
  }

  // 2. Check existing user by email, or create one
  let [userRow] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      avatarColor: users.avatarColor,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(eq(users.email, profile.email))
    .limit(1)

  if (!userRow) {
    const [created] = await db
      .insert(users)
      .values({
        email: profile.email,
        name: profile.name.slice(0, 32),
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        avatarColor: pickAvatarColor(profile.email),
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        avatarColor: users.avatarColor,
        avatarUrl: users.avatarUrl,
      })
    userRow = created
  }

  await db
    .insert(oauthAccounts)
    .values({
      provider,
      providerUserId: profile.providerUserId,
      userId: userRow.id,
    })
    .onConflictDoNothing()

  const token = await signUserToken(userRow)
  return { token, user: userRow }
}
