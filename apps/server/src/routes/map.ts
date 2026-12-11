import type { PlaceSearchResultDTO, RouteSegmentDTO, TransitMode } from '@travelme/shared'
import type { DestinationAnchor } from '../lib/destination.js'
import type { AppEnv } from '../types.js'
import { TransitModeSchema } from '@travelme/shared'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  extractPrimaryDestinationTokens,
  resolveDestinationAnchor,
  resolveDestinationMeta,
  resolveDestinationPhoto,
} from '../lib/destination.js'
import { getLiveExchangeRates } from '../lib/rates.js'
import { requireAuth } from '../middleware/auth.js'

export const mapRoutes = new Hono<AppEnv>()

mapRoutes.use('*', requireAuth)

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const searchCache = new Map<string, CacheEntry<PlaceSearchResultDTO[]>>()
const routeCache = new Map<string, CacheEntry<RouteSegmentDTO>>()

function getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | null {
  const hit = cache.get(key)
  if (!hit)
    return null
  if (Date.now() > hit.expiresAt) {
    cache.delete(key)
    return null
  }
  return hit.value
}

function setCached<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number, maxSize: number) {
  if (cache.size >= maxSize) {
    const firstKey = cache.keys().next().value
    if (firstKey)
      cache.delete(firstKey)
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function buildCurvedCoordinates(
  from: { lat: number, lng: number },
  to: { lat: number, lng: number },
  curvature = 0.14,
  steps = 18,
): Array<[number, number]> {
  const midLat = (from.lat + to.lat) / 2
  const midLng = (from.lng + to.lng) / 2
  const dLat = to.lat - from.lat
  const dLng = to.lng - from.lng
  const ctrlLat = midLat - dLng * curvature
  const ctrlLng = midLng + dLat * curvature
  const pts: Array<[number, number]> = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const inv = 1 - t
    const lat = inv * inv * from.lat + 2 * inv * t * ctrlLat + t * t * to.lat
    const lng = inv * inv * from.lng + 2 * inv * t * ctrlLng + t * t * to.lng
    pts.push([Number(lat.toFixed(6)), Number(lng.toFixed(6))])
  }
  return pts
}

function estimateFallbackDuration(distanceMeters: number, mode: TransitMode): number {
  const speedMap: Record<TransitMode, number> = {
    walk: 1.25,
    subway: 8.5,
    bus: 5.5,
    taxi: 9.0,
    drive: 10.0,
    train: 25.0,
    ferry: 5.0,
    none: 6.0,
  }
  const speed = speedMap[mode] || 6.0
  return Math.max(60, Math.round(distanceMeters / speed))
}

interface NominatimItem {
  name?: string
  display_name?: string
  lat?: string
  lon?: string
  address?: {
    country_code?: string
  }
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number]
  }
  properties?: {
    name?: string
    street?: string
    district?: string
    city?: string
    state?: string
    country?: string
    countrycode?: string
  }
}

async function queryNominatim(
  query: string,
  options?: { countryCode?: string, anchor?: DestinationAnchor | null, bounded?: boolean },
): Promise<PlaceSearchResultDTO[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('q', query)
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('limit', '8')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('accept-language', 'zh-CN,zh,en')

  if (options?.countryCode && /^[A-Z]{2}$/i.test(options.countryCode))
    url.searchParams.set('countrycodes', options.countryCode.toLowerCase())

  if (options?.anchor) {
    const delta = 1.8
    const left = options.anchor.lng - delta
    const right = options.anchor.lng + delta
    const top = options.anchor.lat + delta
    const bottom = options.anchor.lat - delta
    url.searchParams.set('viewbox', `${left.toFixed(4)},${top.toFixed(4)},${right.toFixed(4)},${bottom.toFixed(4)}`)
    if (options.bounded)
      url.searchParams.set('bounded', '1')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5500)
  try {
    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'TravelMe/1.0 (https://travelme.azhi.moe)',
        'Accept': 'application/json',
      },
      signal: controller.signal,
    })
    if (!res.ok)
      return []
    const rows = (await res.json()) as NominatimItem[]
    return rows
      .map((r) => {
        const lat = Number(r.lat)
        const lng = Number(r.lon)
        if (!Number.isFinite(lat) || !Number.isFinite(lng))
          return null
        const displayName = (r.display_name || '').trim()
        const parts = displayName.split(',').map(s => s.trim()).filter(Boolean)
        const name = (r.name || parts[0] || query).trim()
        const address = parts.slice(1, 4).join(', ') || displayName
        return { name, displayName, address, lat, lng }
      })
      .filter((x): x is PlaceSearchResultDTO => x !== null)
  }
  catch {
    return []
  }
  finally {
    clearTimeout(timer)
  }
}

async function queryPhoton(
  query: string,
  options?: { anchor?: DestinationAnchor | null, countryCode?: string },
): Promise<PlaceSearchResultDTO[]> {
  const url = new URL('https://photon.komoot.io/api/')
  url.searchParams.set('q', query)
  url.searchParams.set('limit', '8')
  if (options?.anchor) {
    url.searchParams.set('lat', options.anchor.lat.toFixed(4))
    url.searchParams.set('lon', options.anchor.lng.toFixed(4))
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4500)
  try {
    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'TravelMe/1.0 (https://travelme.azhi.moe)',
        'Accept': 'application/json',
      },
      signal: controller.signal,
    })
    if (!res.ok)
      return []
    const data = (await res.json()) as { features?: PhotonFeature[] }
    const expectedCountry = options?.countryCode?.toUpperCase() || ''
    return (data.features || [])
      .map((f) => {
        const coords = f.geometry?.coordinates
        const props = f.properties
        if (!coords || coords.length < 2 || !props)
          return null
        const [lng, lat] = coords
        if (!Number.isFinite(lat) || !Number.isFinite(lng))
          return null
        if (expectedCountry && props.countrycode && props.countrycode.toUpperCase() !== expectedCountry)
          return null
        const name = (props.name || props.street || props.city || '').trim()
        if (!name)
          return null
        const addrParts = [props.district, props.city, props.state, props.country].filter(Boolean)
        const address = addrParts.join(', ') || name
        return {
          name,
          displayName: address ? `${name}, ${address}` : name,
          address,
          lat,
          lng,
        }
      })
      .filter((x): x is PlaceSearchResultDTO => x !== null)
  }
  catch {
    return []
  }
  finally {
    clearTimeout(timer)
  }
}

function mergeAndRankPlaces(
  candidates: PlaceSearchResultDTO[],
  anchor: DestinationAnchor | null,
): PlaceSearchResultDTO[] {
  const deduped: PlaceSearchResultDTO[] = []
  for (const item of candidates) {
    const exists = deduped.some(
      existing => existing.name.toLowerCase() === item.name.toLowerCase()
        && haversineMeters(existing.lat, existing.lng, item.lat, item.lng) < 400,
    )
    if (!exists)
      deduped.push(item)
  }

  if (!anchor)
    return deduped.slice(0, 6)

  // Filter out absurd cross-country/faraway matches (> 600km from destination anchor)
  const withinRegion = deduped
    .map(item => ({ item, dist: haversineMeters(anchor.lat, anchor.lng, item.lat, item.lng) }))
    .filter(({ dist }) => dist <= 600_000)
    .sort((a, b) => a.dist - b.dist)
    .map(({ item }) => item)

  return withinRegion.slice(0, 6)
}

mapRoutes.get('/search', async (c) => {
  const q = (c.req.query('q') || '').trim()
  const near = (c.req.query('near') || '').trim()
  const rawCountryCode = (c.req.query('countryCode') || '').trim().toUpperCase()

  if (!q)
    return c.json({ results: [] as PlaceSearchResultDTO[] })

  const anchor = await resolveDestinationAnchor(near)
  // Prefer inferred countryCode from destination anchor over potentially stale client countryCode
  const effectiveCountryCode = anchor?.countryCode || rawCountryCode

  const cacheKey = `${q.toLowerCase()}|${near.toLowerCase()}|${effectiveCountryCode}`
  const cached = getCached(searchCache, cacheKey)
  if (cached)
    return c.json({ results: cached })

  const primaryNear = extractPrimaryDestinationTokens(near)[0] || ''
  const hasNearInQuery = Boolean(primaryNear) && q.toLowerCase().includes(primaryNear.toLowerCase())
  const contextualQuery = primaryNear && !hasNearInQuery ? `${primaryNear} ${q}` : q

  // Query Nominatim (destination-biased) and Photon (geo-biased) in parallel
  const [nomContextual, photonResults] = await Promise.all([
    queryNominatim(contextualQuery, { countryCode: effectiveCountryCode, anchor, bounded: false }),
    queryPhoton(q, { anchor, countryCode: effectiveCountryCode }),
  ])

  let combined = mergeAndRankPlaces([...nomContextual, ...photonResults], anchor)

  // If still empty, retry direct query with country constraint (no city prefix, e.g. searching Kyoto landmark from a Tokyo trip)
  if (combined.length === 0) {
    const nomCountry = await queryNominatim(q, { countryCode: effectiveCountryCode, anchor })
    combined = mergeAndRankPlaces(nomCountry, null)
  }

  setCached(searchCache, cacheKey, combined, 30 * 60 * 1000, 300)
  return c.json({ results: combined })
})

const RouteRequestSchema = z.object({
  from: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  to: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  mode: TransitModeSchema.optional().default('none'),
})

interface OsrmResponse {
  code?: string
  routes?: Array<{
    distance?: number
    duration?: number
    geometry?: {
      coordinates?: Array<[number, number]>
    }
  }>
}

mapRoutes.post('/route', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = RouteRequestSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: '路径规划参数错误' }, 400)

  const { from, to, mode } = parsed.data
  const cacheKey = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}:${mode}`
  const cached = getCached(routeCache, cacheKey)
  if (cached)
    return c.json({ route: cached })

  const directMeters = Math.round(haversineMeters(from.lat, from.lng, to.lat, to.lng))

  const useOsrm = (mode === 'walk' || mode === 'taxi' || mode === 'drive' || mode === 'bus')
    && directMeters > 30
    && directMeters < 300_000

  if (useOsrm) {
    const profile = mode === 'walk' ? 'foot' : 'driving'
    const url = `https://router.project-osrm.org/route/v1/${profile}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'TravelMe/1.0' },
        signal: controller.signal,
      })
      if (res.ok) {
        const data = (await res.json()) as OsrmResponse
        const route = data.routes?.[0]
        const coords = route?.geometry?.coordinates
        if (data.code === 'Ok' && coords && coords.length >= 2) {
          const segment: RouteSegmentDTO = {
            coordinates: coords.map(([lng, lat]) => [lat, lng]),
            distanceMeters: Math.round(route.distance ?? directMeters),
            durationSeconds: Math.round(route.duration ?? estimateFallbackDuration(directMeters, mode)),
            source: 'osrm',
          }
          setCached(routeCache, cacheKey, segment, 60 * 60 * 1000, 500)
          return c.json({ route: segment })
        }
      }
    }
    catch {
      // Fallback to curved transit arc below
    }
    finally {
      clearTimeout(timer)
    }
  }

  const segment: RouteSegmentDTO = {
    coordinates: buildCurvedCoordinates(from, to, mode === 'subway' || mode === 'train' ? 0.16 : 0.1),
    distanceMeters: directMeters,
    durationSeconds: estimateFallbackDuration(directMeters, mode),
    source: 'straight',
  }
  setCached(routeCache, cacheKey, segment, 60 * 60 * 1000, 500)
  return c.json({ route: segment })
})

mapRoutes.get('/rates', async (c) => {
  const rates = await getLiveExchangeRates()
  return c.json(rates)
})

mapRoutes.get('/destination-meta', async (c) => {
  const q = (c.req.query('q') || '').trim()
  if (!q)
    return c.json({ meta: null })
  const meta = await resolveDestinationMeta(q)
  return c.json({ meta })
})

mapRoutes.get('/destination-photo', async (c) => {
  const destination = (c.req.query('destination') || '').trim()
  if (!destination)
    return c.json({ url: '', source: 'fallback' as const })
  const photo = await resolveDestinationPhoto(destination)
  return c.json(photo)
})
