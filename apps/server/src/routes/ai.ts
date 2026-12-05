import type { AppEnv } from '../types.js'
import { AiChatSchema, AiGenerateItinerarySchema, AiParseBookingSchema } from '@travelme/shared'
import { asc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { checkAiRateLimit, getAiStatus } from '../ai/client.js'
import { chatWithConcierge, generateTripItinerary, parseBookingText } from '../ai/services.js'
import { db } from '../db/index.js'
import { expenses, itineraryItems, trips } from '../db/schema.js'
import { toItemDTO, toTripDTO } from '../lib/mappers.js'
import { canEditRole, getTripRole, requireAuth } from '../middleware/auth.js'
import { collabHub } from '../ws.js'

export const aiPublicRoutes = new Hono<AppEnv>()
aiPublicRoutes.get('/status', c => c.json(getAiStatus()))

export const tripAiRoutes = new Hono<AppEnv>()
tripAiRoutes.use('*', requireAuth)

tripAiRoutes.post('/generate-itinerary', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  if (!checkAiRateLimit(user.id))
    return c.json({ error: 'AI 请求过于频繁，请稍后再试' }, 429)

  const body = await c.req.json().catch(() => ({}))
  const parsed = AiGenerateItinerarySchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [tripRow] = await db.select().from(trips).where(eq(trips.id, tripId)).limit(1)
  if (!tripRow)
    return c.json({ error: '行程不存在' }, 404)

  try {
    const tripDto = toTripDTO(tripRow)
    const generated = await generateTripItinerary({
      trip: tripDto,
      pace: parsed.data.pace,
      preferences: parsed.data.preferences,
    })

    if (parsed.data.replaceExisting) {
      const existing = await db.select({ id: itineraryItems.id }).from(itineraryItems).where(eq(itineraryItems.tripId, tripId))
      await db.delete(itineraryItems).where(eq(itineraryItems.tripId, tripId))
      for (const row of existing)
        collabHub.broadcast(tripId, { type: 'item_deleted', itemId: row.id, actorName: user.name })
    }

    const dayOrderCounter = new Map<number, number>()
    const createdItems = []
    for (const item of generated) {
      const sortOrder = dayOrderCounter.get(item.dayIndex) ?? 0
      dayOrderCounter.set(item.dayIndex, sortOrder + 1)

      const [inserted] = await db
        .insert(itineraryItems)
        .values({
          ...item,
          tripId,
          sortOrder,
          timezone: tripRow.timezone,
          updatedBy: user.id,
          updatedAt: new Date(),
        })
        .returning()

      const dto = toItemDTO(inserted)
      createdItems.push(dto)
      collabHub.broadcast(tripId, { type: 'item_created', item: dto, actorName: `${user.name} (AI)` })
    }

    await db.update(trips).set({ updatedAt: new Date() }).where(eq(trips.id, tripId))
    return c.json({ items: createdItems }, 201)
  }
  catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 生成失败' }, 502)
  }
})

tripAiRoutes.post('/parse-booking', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  if (!checkAiRateLimit(user.id))
    return c.json({ error: 'AI 请求过于频繁，请稍后再试' }, 429)

  const body = await c.req.json().catch(() => null)
  const parsed = AiParseBookingSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [tripRow] = await db.select().from(trips).where(eq(trips.id, tripId)).limit(1)
  if (!tripRow)
    return c.json({ error: '行程不存在' }, 404)

  try {
    const tripDto = toTripDTO(tripRow)
    const extracted = await parseBookingText(tripDto, parsed.data.text)
    const createdItems = []

    for (const item of extracted) {
      const [inserted] = await db
        .insert(itineraryItems)
        .values({
          ...item,
          tripId,
          sortOrder: 99,
          timezone: tripRow.timezone,
          updatedBy: user.id,
          updatedAt: new Date(),
        })
        .returning()

      const dto = toItemDTO(inserted)
      createdItems.push(dto)
      collabHub.broadcast(tripId, { type: 'item_created', item: dto, actorName: `${user.name} (AI)` })
    }

    await db.update(trips).set({ updatedAt: new Date() }).where(eq(trips.id, tripId))
    return c.json({ items: createdItems }, 201)
  }
  catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 解析失败' }, 502)
  }
})

tripAiRoutes.post('/chat', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  const role = await getTripRole(tripId, user.id)
  if (!role)
    return c.json({ error: '无权访问该行程' }, 403)

  if (!checkAiRateLimit(user.id))
    return c.json({ error: 'AI 请求过于频繁，请稍后再试' }, 429)

  const body = await c.req.json().catch(() => null)
  const parsed = AiChatSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [tripRow] = await db.select().from(trips).where(eq(trips.id, tripId)).limit(1)
  if (!tripRow)
    return c.json({ error: '行程不存在' }, 404)

  const [itemRows, expenseRows] = await Promise.all([
    db
      .select()
      .from(itineraryItems)
      .where(eq(itineraryItems.tripId, tripId))
      .orderBy(asc(itineraryItems.dayIndex), asc(itineraryItems.sortOrder)),
    db.select({ baseAmount: expenses.baseAmount }).from(expenses).where(eq(expenses.tripId, tripId)),
  ])

  const itemSummary = itemRows
    .slice(0, 30)
    .map(i => `Day ${i.dayIndex + 1} ${i.startTime || ''} ${i.title}${i.locationName ? ` (${i.locationName})` : ''}`)
    .join('\n')
  const totalSpent = expenseRows.reduce((sum, e) => sum + e.baseAmount, 0)

  try {
    const reply = await chatWithConcierge({
      trip: toTripDTO(tripRow),
      itemSummary,
      totalSpent,
      history: parsed.data.history,
      message: parsed.data.message,
    })
    return c.json({ reply })
  }
  catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 对话失败' }, 502)
  }
})
