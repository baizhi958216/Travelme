import type { AppEnv } from '../types.js'
import { CreateItemSchema, ReorderItemsSchema, UpdateItemSchema } from '@travelme/shared'
import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db/index.js'
import { itineraryItems, trips } from '../db/schema.js'
import { toItemDTO } from '../lib/mappers.js'
import { canEditRole, getTripRole, requireAuth } from '../middleware/auth.js'
import { collabHub } from '../ws.js'

export const itemRoutes = new Hono<AppEnv>()

itemRoutes.use('*', requireAuth)

itemRoutes.post('/', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  const body = await c.req.json().catch(() => null)
  const parsed = CreateItemSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [created] = await db
    .insert(itineraryItems)
    .values({
      ...parsed.data,
      tripId,
      updatedBy: user.id,
      updatedAt: new Date(),
    })
    .returning()

  await db.update(trips).set({ updatedAt: new Date() }).where(eq(trips.id, tripId))

  const dto = toItemDTO(created)
  collabHub.broadcast(tripId, { type: 'item_created', item: dto, actorName: user.name })
  return c.json({ item: dto }, 201)
})

itemRoutes.post('/reorder', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  const body = await c.req.json().catch(() => null)
  const parsed = ReorderItemsSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: '排序参数错误' }, 400)

  await Promise.all(
    parsed.data.items.map(it =>
      db
        .update(itineraryItems)
        .set({ dayIndex: it.dayIndex, sortOrder: it.sortOrder, updatedAt: new Date() })
        .where(and(eq(itineraryItems.id, it.id), eq(itineraryItems.tripId, tripId))),
    ),
  )

  collabHub.broadcast(tripId, { type: 'items_reordered', items: parsed.data.items, actorName: user.name })
  return c.json({ ok: true })
})

itemRoutes.patch('/:itemId', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  const itemId = c.req.param('itemId')
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  const body = await c.req.json().catch(() => null)
  const parsed = UpdateItemSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [updated] = await db
    .update(itineraryItems)
    .set({
      ...parsed.data,
      updatedBy: user.id,
      updatedAt: new Date(),
    })
    .where(and(eq(itineraryItems.id, itemId), eq(itineraryItems.tripId, tripId)))
    .returning()

  if (!updated)
    return c.json({ error: '活动不存在' }, 404)

  await db.update(trips).set({ updatedAt: new Date() }).where(eq(trips.id, tripId))

  const dto = toItemDTO(updated)
  collabHub.broadcast(tripId, { type: 'item_updated', item: dto, actorName: user.name })
  return c.json({ item: dto })
})

itemRoutes.delete('/:itemId', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  const itemId = c.req.param('itemId')
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  await db
    .delete(itineraryItems)
    .where(and(eq(itineraryItems.id, itemId), eq(itineraryItems.tripId, tripId)))

  collabHub.broadcast(tripId, { type: 'item_deleted', itemId, actorName: user.name })
  return c.json({ ok: true })
})
