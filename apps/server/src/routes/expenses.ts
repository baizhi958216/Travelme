import type { AppEnv } from '../types.js'
import { CreateExpenseSchema, getExchangeRate } from '@travelme/shared'
import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db/index.js'
import { expenses, trips } from '../db/schema.js'
import { toExpenseDTO } from '../lib/mappers.js'
import { getLiveExchangeRates } from '../lib/rates.js'
import { canEditRole, getTripRole, requireAuth } from '../middleware/auth.js'
import { collabHub } from '../ws.js'

export const expenseRoutes = new Hono<AppEnv>()

expenseRoutes.use('*', requireAuth)

expenseRoutes.post('/', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  const body = await c.req.json().catch(() => null)
  const parsed = CreateExpenseSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [trip] = await db.select({ baseCurrency: trips.baseCurrency }).from(trips).where(eq(trips.id, tripId)).limit(1)
  if (!trip)
    return c.json({ error: '行程不存在' }, 404)

  let rate = parsed.data.exchangeRate
  if (rate == null) {
    const liveRates = await getLiveExchangeRates()
    rate = getExchangeRate(parsed.data.currency, trip.baseCurrency, liveRates.ratesToCNY)
  }
  const baseAmount = Math.round(parsed.data.amount * rate * 100) / 100

  const [created] = await db
    .insert(expenses)
    .values({
      ...parsed.data,
      tripId,
      exchangeRate: rate,
      baseAmount,
    })
    .returning()

  const dto = toExpenseDTO(created)
  collabHub.broadcast(tripId, { type: 'expense_created', expense: dto, actorName: user.name })
  return c.json({ expense: dto }, 201)
})

expenseRoutes.delete('/:expenseId', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id') || ''
  const expenseId = c.req.param('expenseId')
  if (!canEditRole(await getTripRole(tripId, user.id)))
    return c.json({ error: '无编辑权限' }, 403)

  await db
    .delete(expenses)
    .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, tripId)))

  collabHub.broadcast(tripId, { type: 'expense_deleted', expenseId, actorName: user.name })
  return c.json({ ok: true })
})
