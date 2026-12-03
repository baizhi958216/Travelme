import type { AppEnv } from '../types.js'
import { CreateChecklistSchema, UpdateChecklistSchema } from '@travelme/shared'
import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db/index.js'
import { checklists } from '../db/schema.js'
import { toChecklistDTO } from '../lib/mappers.js'
import { canEditRole, getTripRole, requireAuth } from '../middleware/auth.js'
import { collabHub } from '../ws.js'

export const checklistRoutes = new Hono<AppEnv>()

checklistRoutes.use('*', requireAuth)

checklistRoutes.post('/', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  const body = await c.req.json().catch(() => null)
  const parsed = CreateChecklistSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [created] = await db
    .insert(checklists)
    .values({
      ...parsed.data,
      tripId,
      updatedAt: new Date(),
    })
    .returning()

  const dto = toChecklistDTO(created)
  collabHub.broadcast(tripId, { type: 'checklist_created', item: dto, actorName: user.name })
  return c.json({ item: dto }, 201)
})

checklistRoutes.patch('/:itemId', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  const itemId = c.req.param('itemId')
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  const body = await c.req.json().catch(() => null)
  const parsed = UpdateChecklistSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [updated] = await db
    .update(checklists)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(checklists.id, itemId), eq(checklists.tripId, tripId)))
    .returning()

  if (!updated)
    return c.json({ error: '清单项不存在' }, 404)

  const dto = toChecklistDTO(updated)
  collabHub.broadcast(tripId, { type: 'checklist_updated', item: dto, actorName: user.name })
  return c.json({ item: dto })
})

checklistRoutes.delete('/:itemId', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  const itemId = c.req.param('itemId')
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  await db
    .delete(checklists)
    .where(and(eq(checklists.id, itemId), eq(checklists.tripId, tripId)))

  collabHub.broadcast(tripId, { type: 'checklist_deleted', itemId, actorName: user.name })
  return c.json({ ok: true })
})
