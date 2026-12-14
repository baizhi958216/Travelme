import type { UserPublic } from '@travelme/shared'
import { Buffer } from 'node:buffer'
import crypto from 'node:crypto'
import { eq } from 'drizzle-orm'
import { sign, verify } from 'hono/jwt'
import { db } from './db/index.js'
import { users } from './db/schema.js'

const JWT_SECRET = process.env.JWT_SECRET || 'travelme-dev-secret-change-in-production'

const AVATAR_COLORS = [
  '#7FB69E', // sage
  '#7BAFD4', // sky
  '#F2A679', // apricot
  '#B39CD0', // lavender
  '#E89BA5', // sakura
  '#D9B86C', // honey
]

export function pickAvatarColor(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++)
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':')
  if (!salt || !key)
    return false
  const derived = crypto.scryptSync(password, salt, 64)
  const keyBuf = Buffer.from(key, 'hex')
  if (derived.length !== keyBuf.length)
    return false
  return crypto.timingSafeEqual(derived, keyBuf)
}

export function generateInviteCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase()
}

export async function signUserToken(user: UserPublic): Promise<string> {
  return sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30, // 30 days
    },
    JWT_SECRET,
  )
}

export async function verifyUserToken(token: string): Promise<UserPublic | null> {
  try {
    const payload = await verify(token, JWT_SECRET, 'HS256')
    const userId = typeof payload.sub === 'string' ? payload.sub : null
    if (!userId)
      return null
    const [row] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        avatarColor: users.avatarColor,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
    return row ?? null
  }
  catch {
    return null
  }
}
