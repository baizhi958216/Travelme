import type { ActivityCategory, MemberRole, TripDetailDTO, TripInvitePreviewDTO, TripMemberDTO, TripMemberPreviewDTO, TripScope } from '@travelme/shared'
import type { AppEnv } from '../types.js'
import { CreateTripSchema, getTripDayCount, JoinTripSchema, UpdateTripSchema } from '@travelme/shared'
import { asc, desc, eq, inArray } from 'drizzle-orm'
import { Hono } from 'hono'
import { generateInviteCode, verifyUserToken } from '../auth.js'
import { db } from '../db/index.js'
import { checklists, expenses, itineraryItems, tripMembers, trips, users } from '../db/schema.js'
import { resolveDestinationPhoto } from '../lib/destination.js'
import { toChecklistDTO, toExpenseDTO, toItemDTO, toTripDTO } from '../lib/mappers.js'
import { canEditRole, getTripRole, requireAuth } from '../middleware/auth.js'
import { collabHub } from '../ws.js'

export const tripPublicRoutes = new Hono<AppEnv>()

tripPublicRoutes.get('/invite/:code', async (c) => {
  const rawCode = (c.req.param('code') || '').trim().toUpperCase()
  if (rawCode.length < 4 || rawCode.length > 32)
    return c.json({ error: '请输入有效的邀请码' }, 400)

  const [trip] = await db.select().from(trips).where(eq(trips.inviteCode, rawCode)).limit(1)
  if (!trip)
    return c.json({ error: '邀请码无效或行程不存在' }, 404)

  const [memberRows, itemRows] = await Promise.all([
    db
      .select({
        userId: tripMembers.userId,
        role: tripMembers.role,
        id: users.id,
        name: users.name,
        avatarColor: users.avatarColor,
        avatarUrl: users.avatarUrl,
      })
      .from(tripMembers)
      .innerJoin(users, eq(tripMembers.userId, users.id))
      .where(eq(tripMembers.tripId, trip.id))
      .orderBy(asc(tripMembers.joinedAt)),
    db
      .select({
        dayIndex: itineraryItems.dayIndex,
        title: itineraryItems.title,
        category: itineraryItems.category,
      })
      .from(itineraryItems)
      .where(eq(itineraryItems.tripId, trip.id))
      .orderBy(asc(itineraryItems.dayIndex), asc(itineraryItems.sortOrder), asc(itineraryItems.startTime)),
  ])

  let isMember: boolean | undefined
  const authHeader = c.req.header('Authorization') || ''
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim()
    if (token) {
      const user = await verifyUserToken(token)
      if (user)
        isMember = memberRows.some(m => m.userId === user.id)
    }
  }

  const hostRow = memberRows.find(m => m.userId === trip.createdBy)
    ?? memberRows.find(m => m.role === 'owner')
    ?? memberRows[0]
    ?? null

  const preview: TripInvitePreviewDTO = {
    tripId: trip.id,
    title: trip.title,
    destination: trip.destination,
    countryCode: trip.countryCode,
    scope: (trip.scope === 'international' ? 'international' : 'domestic') as TripScope,
    startDate: trip.startDate,
    endDate: trip.endDate,
    coverTheme: trip.coverTheme,
    coverUrl: trip.coverUrl,
    inviteCode: trip.inviteCode,
    notes: trip.notes,
    totalDays: getTripDayCount(trip.startDate, trip.endDate),
    itemCount: itemRows.length,
    memberCount: memberRows.length,
    highlights: itemRows.slice(0, 5).map(item => ({
      dayIndex: item.dayIndex,
      title: item.title,
      category: item.category as ActivityCategory,
    })),
    host: hostRow
      ? {
          id: hostRow.id,
          name: hostRow.name,
          avatarColor: hostRow.avatarColor,
          avatarUrl: hostRow.avatarUrl || '',
        }
      : null,
    memberPreviews: memberRows.slice(0, 5).map(m => ({
      id: m.id,
      name: m.name,
      avatarColor: m.avatarColor,
      avatarUrl: m.avatarUrl || '',
    })),
    ...(isMember !== undefined ? { isMember } : {}),
  }

  return c.json({ preview })
})

export const tripRoutes = new Hono<AppEnv>()

tripRoutes.use('*', requireAuth)

tripRoutes.get('/', async (c) => {
  const user = c.get('user')
  const memberships = await db
    .select({
      trip: trips,
      role: tripMembers.role,
    })
    .from(tripMembers)
    .innerJoin(trips, eq(tripMembers.tripId, trips.id))
    .where(eq(tripMembers.userId, user.id))
    .orderBy(desc(trips.updatedAt))

  const tripIds = memberships.map(m => m.trip.id)
  const counts = new Map<string, number>()
  const previews = new Map<string, TripMemberPreviewDTO[]>()
  if (tripIds.length > 0) {
    const memberRows = await db
      .select({
        tripId: tripMembers.tripId,
        id: users.id,
        name: users.name,
        avatarColor: users.avatarColor,
        avatarUrl: users.avatarUrl,
      })
      .from(tripMembers)
      .innerJoin(users, eq(tripMembers.userId, users.id))
      .where(inArray(tripMembers.tripId, tripIds))
      .orderBy(asc(tripMembers.joinedAt))

    for (const r of memberRows) {
      counts.set(r.tripId, (counts.get(r.tripId) ?? 0) + 1)
      const list = previews.get(r.tripId) ?? []
      if (list.length < 4) {
        list.push({ id: r.id, name: r.name, avatarColor: r.avatarColor, avatarUrl: r.avatarUrl || '' })
        previews.set(r.tripId, list)
      }
    }
  }

  return c.json({
    trips: memberships.map(m =>
      toTripDTO(m.trip, {
        role: m.role as MemberRole,
        memberCount: counts.get(m.trip.id) ?? 1,
        memberPreviews: previews.get(m.trip.id) ?? [],
      }),
    ),
  })
})

tripRoutes.post('/', async (c) => {
  const user = c.get('user')
  const body = await c.req.json().catch(() => null)
  const parsed = CreateTripSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  let resolvedCoverUrl = parsed.data.coverUrl?.trim() || ''
  if (!resolvedCoverUrl) {
    try {
      const photo = await Promise.race([
        resolveDestinationPhoto(parsed.data.destination),
        new Promise<{ url: string }>(resolve => setTimeout(() => resolve({ url: '' }), 2200)),
      ])
      resolvedCoverUrl = photo.url || ''
    }
    catch {
      resolvedCoverUrl = ''
    }
  }

  const [created] = await db
    .insert(trips)
    .values({
      ...parsed.data,
      coverUrl: resolvedCoverUrl,
      inviteCode: generateInviteCode(),
      createdBy: user.id,
    })
    .returning()

  await db.insert(tripMembers).values({
    tripId: created.id,
    userId: user.id,
    role: 'owner',
  })

  const defaultChecklist = parsed.data.scope === 'international'
    ? [
        { title: '护照与有效签证', category: 'documents' },
        { title: '国际漫游 / eSIM 流量卡', category: 'electronics' },
        { title: '转换插头 & 充电宝', category: 'electronics' },
        { title: '外币现金 & 信用卡', category: 'documents' },
      ]
    : [
        { title: '身份证', category: 'documents' },
        { title: '充电宝 & 数据线', category: 'electronics' },
        { title: '常备药品与防晒', category: 'medicine' },
      ]

  await db.insert(checklists).values(
    defaultChecklist.map(item => ({
      tripId: created.id,
      title: item.title,
      category: item.category,
      isDone: false,
    })),
  )

  return c.json({
    trip: toTripDTO(created, {
      role: 'owner',
      memberCount: 1,
      memberPreviews: [{ id: user.id, name: user.name, avatarColor: user.avatarColor, avatarUrl: user.avatarUrl || '' }],
    }),
  }, 201)
})

tripRoutes.post('/join', async (c) => {
  const user = c.get('user')
  const body = await c.req.json().catch(() => null)
  const parsed = JoinTripSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: '请输入有效的邀请码' }, 400)

  const code = parsed.data.inviteCode.trim().toUpperCase()
  const [trip] = await db.select().from(trips).where(eq(trips.inviteCode, code)).limit(1)
  if (!trip)
    return c.json({ error: '邀请码无效或行程不存在' }, 404)

  const existingRole = await getTripRole(trip.id, user.id)
  if (!existingRole) {
    const [inserted] = await db
      .insert(tripMembers)
      .values({
        tripId: trip.id,
        userId: user.id,
        role: 'editor',
      })
      .returning()

    const memberDto: TripMemberDTO = {
      userId: user.id,
      role: 'editor',
      joinedAt: inserted.joinedAt.toISOString(),
      user,
    }
    collabHub.broadcast(trip.id, { type: 'member_joined', member: memberDto })
  }

  return c.json({ trip: toTripDTO(trip, { role: existingRole ?? 'editor' }) })
})

tripRoutes.get('/:id', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id')
  const role = await getTripRole(tripId, user.id)
  if (!role)
    return c.json({ error: '无权访问该行程' }, 403)

  const [trip] = await db.select().from(trips).where(eq(trips.id, tripId)).limit(1)
  if (!trip)
    return c.json({ error: '行程不存在' }, 404)

  const [memberRows, itemRows, expenseRows, checklistRows] = await Promise.all([
    db
      .select({
        userId: tripMembers.userId,
        role: tripMembers.role,
        joinedAt: tripMembers.joinedAt,
        user: {
          id: users.id,
          email: users.email,
          name: users.name,
          avatarColor: users.avatarColor,
          avatarUrl: users.avatarUrl,
        },
      })
      .from(tripMembers)
      .innerJoin(users, eq(tripMembers.userId, users.id))
      .where(eq(tripMembers.tripId, tripId))
      .orderBy(asc(tripMembers.joinedAt)),
    db
      .select()
      .from(itineraryItems)
      .where(eq(itineraryItems.tripId, tripId))
      .orderBy(asc(itineraryItems.dayIndex), asc(itineraryItems.sortOrder), asc(itineraryItems.startTime)),
    db
      .select()
      .from(expenses)
      .where(eq(expenses.tripId, tripId))
      .orderBy(desc(expenses.spentAt), desc(expenses.createdAt)),
    db
      .select()
      .from(checklists)
      .where(eq(checklists.tripId, tripId))
      .orderBy(asc(checklists.isDone), desc(checklists.updatedAt)),
  ])

  const detail: TripDetailDTO = {
    ...toTripDTO(trip, { role, memberCount: memberRows.length }),
    members: memberRows.map(m => ({
      userId: m.userId,
      role: m.role as MemberRole,
      joinedAt: m.joinedAt.toISOString(),
      user: m.user,
    })),
    items: itemRows.map(toItemDTO),
    expenses: expenseRows.map(toExpenseDTO),
    checklists: checklistRows.map(toChecklistDTO),
  }

  return c.json({ trip: detail })
})

tripRoutes.patch('/:id', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id')
  const role = await getTripRole(tripId, user.id)
  if (!canEditRole(role))
    return c.json({ error: '无编辑权限' }, 403)

  const body = await c.req.json().catch(() => null)
  const parsed = UpdateTripSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)

  const [updated] = await db
    .update(trips)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(trips.id, tripId))
    .returning()

  if (!updated)
    return c.json({ error: '行程不存在' }, 404)

  const dto = toTripDTO(updated, { role: role! })
  collabHub.broadcast(tripId, { type: 'trip_updated', trip: dto, actorName: user.name })
  return c.json({ trip: dto })
})

tripRoutes.delete('/:id', async (c) => {
  const user = c.get('user')
  const tripId = c.req.param('id')
  const role = await getTripRole(tripId, user.id)
  if (role !== 'owner')
    return c.json({ error: '仅行程创建者可删除行程' }, 403)

  await db.delete(trips).where(eq(trips.id, tripId))
  return c.json({ ok: true })
})
