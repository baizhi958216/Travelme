import type { UserPublic } from '@travelme/shared'
import type { OAuthProvider } from '../oauth.js'
import type { AppEnv } from '../types.js'
import { LoginSchema, RegisterSchema } from '@travelme/shared'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { hashPassword, pickAvatarColor, signUserToken, verifyPassword } from '../auth.js'
import { db } from '../db/index.js'
import { users } from '../db/schema.js'
import { requireAuth } from '../middleware/auth.js'
import {
  buildAuthorizeUrl,
  createOAuthState,
  exchangeAppleCode,
  exchangeGithubCode,
  exchangeGoogleCode,
  getCallbackUrl,
  getProviderAvailability,
  upsertOAuthUser,
  verifyOAuthState,
} from '../oauth.js'

export const authRoutes = new Hono<AppEnv>()

authRoutes.post('/register', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = RegisterSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const email = parsed.data.email.trim().toLowerCase()
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1)
  if (existing.length > 0)
    return c.json({ error: '该邮箱已注册' }, 409)

  const [created] = await db
    .insert(users)
    .values({
      email,
      name: parsed.data.name.trim(),
      passwordHash: hashPassword(parsed.data.password),
      avatarColor: pickAvatarColor(email),
    })
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      avatarColor: users.avatarColor,
    })

  const token = await signUserToken(created)
  return c.json({ token, user: created }, 201)
})

authRoutes.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = LoginSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const email = parsed.data.email.trim().toLowerCase()
  const [userRow] = await db.select().from(users).where(eq(users.email, email)).limit(1)
  if (!userRow || !verifyPassword(parsed.data.password, userRow.passwordHash))
    return c.json({ error: '邮箱或密码错误' }, 401)

  const user: UserPublic = {
    id: userRow.id,
    email: userRow.email,
    name: userRow.name,
    avatarColor: userRow.avatarColor,
  }
  const token = await signUserToken(user)
  return c.json({ token, user })
})

authRoutes.get('/me', requireAuth, c => c.json({ user: c.get('user') }))

authRoutes.get('/providers', c => c.json({ providers: getProviderAvailability() }))

authRoutes.get('/oauth/:provider/start', async (c) => {
  const provider = c.req.param('provider') as OAuthProvider
  if (!['github', 'google', 'apple'].includes(provider))
    return c.json({ error: '不支持的登录方式' }, 400)

  const availability = getProviderAvailability()
  const origin = new URL(c.req.url).origin
  const redirect = c.req.query('redirect') || `${origin}/`

  if (!availability[provider]) {
    const errMsg = encodeURIComponent(`尚未在服务端配置 ${provider.toUpperCase()} OAuth 密钥`)
    return c.redirect(`${redirect}#oauth_error=${errMsg}`)
  }

  const state = await createOAuthState(provider, redirect)
  const callbackUrl = getCallbackUrl(provider, origin)
  return c.redirect(buildAuthorizeUrl(provider, state, callbackUrl))
})

async function handleOAuthCallback(
  provider: OAuthProvider,
  code: string,
  stateStr: string,
  origin: string,
  rawUserJson?: string,
): Promise<string> {
  const state = await verifyOAuthState(stateStr)
  const fallbackRedirect = `${origin}/`
  const redirect = state?.redirect || fallbackRedirect

  if (!state || state.provider !== provider || !code)
    return `${redirect}#oauth_error=${encodeURIComponent('授权状态已过期，请重试')}`

  try {
    const callbackUrl = getCallbackUrl(provider, origin)
    const profile = provider === 'github'
      ? await exchangeGithubCode(code, callbackUrl)
      : provider === 'google'
        ? await exchangeGoogleCode(code, callbackUrl)
        : await exchangeAppleCode(code, callbackUrl, rawUserJson)

    const { token } = await upsertOAuthUser(provider, profile)
    return `${redirect}#oauth_token=${encodeURIComponent(token)}`
  }
  catch (err) {
    const msg = err instanceof Error ? err.message : '第三方登录失败'
    return `${redirect}#oauth_error=${encodeURIComponent(msg)}`
  }
}

authRoutes.get('/oauth/github/callback', async (c) => {
  const origin = new URL(c.req.url).origin
  const target = await handleOAuthCallback('github', c.req.query('code') || '', c.req.query('state') || '', origin)
  return c.redirect(target)
})

authRoutes.get('/oauth/google/callback', async (c) => {
  const origin = new URL(c.req.url).origin
  const target = await handleOAuthCallback('google', c.req.query('code') || '', c.req.query('state') || '', origin)
  return c.redirect(target)
})

authRoutes.post('/oauth/apple/callback', async (c) => {
  const origin = new URL(c.req.url).origin
  const form = await c.req.parseBody()
  const code = typeof form.code === 'string' ? form.code : ''
  const state = typeof form.state === 'string' ? form.state : ''
  const rawUser = typeof form.user === 'string' ? form.user : undefined
  const target = await handleOAuthCallback('apple', code, state, origin, rawUser)
  return c.redirect(target)
})
