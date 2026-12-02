import type { MemberRole } from '@travelme/shared'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types.js'
import { and, eq } from 'drizzle-orm'
import { verifyUserToken } from '../auth.js'
import { db } from '../db/index.js'
import { tripMembers } from '../db/schema.js'

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = c.req.header('Authorization') || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  const user = token ? await verifyUserToken(token) : null
  if (!user)
    return c.json({ error: '未登录或登录已过期' }, 401)
  c.set('user', user)
  await next()
}

export async function getTripRole(tripId: string, userId: string): Promise<MemberRole | null> {
  const [row] = await db
    .select({ role: tripMembers.role })
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, userId)))
    .limit(1)
  return (row?.role as MemberRole) ?? null
}

export function canEditRole(role: MemberRole | null): boolean {
  return role === 'owner' || role === 'editor'
}
