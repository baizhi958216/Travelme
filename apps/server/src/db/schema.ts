import type { Buffer } from 'node:buffer'
import {
  boolean,
  customType,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

const bytea = customType<{ data: Buffer, driverData: Buffer }>({
  dataType() {
    return 'bytea'
  },
})

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  avatarColor: text('avatar_color').notNull().default('#7FB69E'),
  avatarUrl: text('avatar_url').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const media = pgTable('media', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
  mimeType: text('mime_type').notNull(),
  data: bytea('data').notNull(),
  size: integer('size').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const oauthAccounts = pgTable('oauth_accounts', {
  provider: text('provider').notNull(),
  providerUserId: text('provider_user_id').notNull(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [
  primaryKey({ columns: [table.provider, table.providerUserId] }),
])

export const trips = pgTable('trips', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  destination: text('destination').notNull(),
  countryCode: text('country_code').notNull().default('CN'),
  scope: text('scope').notNull().default('domestic'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  baseCurrency: text('base_currency').notNull().default('CNY'),
  timezone: text('timezone').notNull().default('Asia/Shanghai'),
  coverTheme: text('cover_theme').notNull().default('sakura'),
  coverUrl: text('cover_url').notNull().default(''),
  inviteCode: text('invite_code').notNull().unique(),
  notes: text('notes').notNull().default(''),
  memo: text('memo').notNull().default(''),
  createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const tripMembers = pgTable('trip_members', {
  tripId: uuid('trip_id').notNull().references(() => trips.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: text('role').notNull().default('editor'),
  joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [
  primaryKey({ columns: [table.tripId, table.userId] }),
])

export const itineraryItems = pgTable('itinerary_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  tripId: uuid('trip_id').notNull().references(() => trips.id, { onDelete: 'cascade' }),
  dayIndex: integer('day_index').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
  title: text('title').notNull(),
  category: text('category').notNull().default('sightseeing'),
  status: text('status').notNull().default('none'),
  startTime: text('start_time').notNull().default(''),
  endTime: text('end_time').notNull().default(''),
  timezone: text('timezone').notNull().default(''),
  locationName: text('location_name').notNull().default(''),
  address: text('address').notNull().default(''),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  bookingRef: text('booking_ref').notNull().default(''),
  costEstimate: doublePrecision('cost_estimate').notNull().default(0),
  currency: text('currency').notNull().default('CNY'),
  notes: text('notes').notNull().default(''),
  transitMode: text('transit_mode').notNull().default('none'),
  transitDetail: text('transit_detail').notNull().default(''),
  transitDuration: text('transit_duration').notNull().default(''),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const expenses = pgTable('expenses', {
  id: uuid('id').defaultRandom().primaryKey(),
  tripId: uuid('trip_id').notNull().references(() => trips.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  amount: doublePrecision('amount').notNull(),
  currency: text('currency').notNull().default('CNY'),
  exchangeRate: doublePrecision('exchange_rate').notNull().default(1),
  baseAmount: doublePrecision('base_amount').notNull(),
  category: text('category').notNull().default('food'),
  paidByUserId: uuid('paid_by_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  splitUserIds: jsonb('split_user_ids').$type<string[]>().notNull(),
  spentAt: text('spent_at').notNull(),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const checklists = pgTable('checklists', {
  id: uuid('id').defaultRandom().primaryKey(),
  tripId: uuid('trip_id').notNull().references(() => trips.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  category: text('category').notNull().default('essentials'),
  assigneeUserId: uuid('assignee_user_id').references(() => users.id, { onDelete: 'set null' }),
  isDone: boolean('is_done').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})
