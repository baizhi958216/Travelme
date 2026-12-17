import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema.js'

const { Pool } = pg

const connectionString = process.env.DATABASE_URL || 'postgres://travelme:travelme@localhost:5432/travelme'

export const pool = new Pool({
  connectionString,
  max: 20,
})

export const db = drizzle(pool, { schema })

export async function ensureSchema(): Promise<void> {
  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#7FB69E',
      avatar_url TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS media (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
      mime_type TEXT NOT NULL,
      data BYTEA NOT NULL,
      size INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS oauth_accounts (
      provider TEXT NOT NULL,
      provider_user_id TEXT NOT NULL,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (provider, provider_user_id)
    );

    CREATE TABLE IF NOT EXISTS trips (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT NOT NULL,
      destination TEXT NOT NULL,
      country_code TEXT NOT NULL DEFAULT 'CN',
      scope TEXT NOT NULL DEFAULT 'domestic',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      base_currency TEXT NOT NULL DEFAULT 'CNY',
      timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
      cover_theme TEXT NOT NULL DEFAULT 'sakura',
      cover_url TEXT NOT NULL DEFAULT '',
      invite_code TEXT NOT NULL UNIQUE,
      notes TEXT NOT NULL DEFAULT '',
      memo TEXT NOT NULL DEFAULT '',
      created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS trip_members (
      trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'editor',
      joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (trip_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS itinerary_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      day_index INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'sightseeing',
      status TEXT NOT NULL DEFAULT 'none',
      start_time TEXT NOT NULL DEFAULT '',
      end_time TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT '',
      location_name TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      lat DOUBLE PRECISION,
      lng DOUBLE PRECISION,
      booking_ref TEXT NOT NULL DEFAULT '',
      cost_estimate DOUBLE PRECISION NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'CNY',
      notes TEXT NOT NULL DEFAULT '',
      transit_mode TEXT NOT NULL DEFAULT 'none',
      transit_detail TEXT NOT NULL DEFAULT '',
      transit_duration TEXT NOT NULL DEFAULT '',
      updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '';
    ALTER TABLE trips ADD COLUMN IF NOT EXISTS cover_url TEXT NOT NULL DEFAULT '';
    ALTER TABLE trips ADD COLUMN IF NOT EXISTS memo TEXT NOT NULL DEFAULT '';
    ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS transit_mode TEXT NOT NULL DEFAULT 'none';
    ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS transit_detail TEXT NOT NULL DEFAULT '';
    ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS transit_duration TEXT NOT NULL DEFAULT '';
    ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'none';

    CREATE INDEX IF NOT EXISTS idx_itinerary_trip_day ON itinerary_items(trip_id, day_index, sort_order);

    CREATE TABLE IF NOT EXISTS expenses (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL,
      currency TEXT NOT NULL DEFAULT 'CNY',
      exchange_rate DOUBLE PRECISION NOT NULL DEFAULT 1,
      base_amount DOUBLE PRECISION NOT NULL,
      category TEXT NOT NULL DEFAULT 'food',
      paid_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      split_user_ids JSONB NOT NULL,
      spent_at TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_trip ON expenses(trip_id, spent_at);

    CREATE TABLE IF NOT EXISTS checklists (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'essentials',
      assignee_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      is_done BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_checklists_trip ON checklists(trip_id);
  `)
}
