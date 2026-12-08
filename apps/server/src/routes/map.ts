import type { PlaceSearchResultDTO, RouteSegmentDTO, TransitMode } from '@travelme/shared'
import type { AppEnv } from '../types.js'
import { TransitModeSchema } from '@travelme/shared'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.js'

export const mapRoutes = new Hono<AppEnv>()

mapRoutes.use('*', requireAuth)

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

interface DestinationAnchor {
  countryCode: string
  lat: number
  lng: number
  englishName: string
}

const searchCache = new Map<string, CacheEntry<PlaceSearchResultDTO[]>>()
const routeCache = new Map<string, CacheEntry<RouteSegmentDTO>>()
const anchorCache = new Map<string, CacheEntry<DestinationAnchor | null>>()

// Built-in anchors for popular travel destinations so searches stay geographically accurate
const KNOWN_DESTINATION_ANCHORS: Array<{ keywords: string[], anchor: DestinationAnchor }> = [
  { keywords: ['东京', 'tokyo', '涩谷', '新宿', '秋叶原', '浅草'], anchor: { countryCode: 'JP', lat: 35.6812, lng: 139.7671, englishName: 'Tokyo' } },
  { keywords: ['京都', 'kyoto', '岚山', '清水寺', '伏见'], anchor: { countryCode: 'JP', lat: 35.0116, lng: 135.7681, englishName: 'Kyoto' } },
  { keywords: ['大阪', 'osaka', '关西', '奈良', '神户'], anchor: { countryCode: 'JP', lat: 34.6937, lng: 135.5023, englishName: 'Osaka' } },
  { keywords: ['北海道', '札幌', '小樽', 'hokkaido', 'sapporo'], anchor: { countryCode: 'JP', lat: 43.0618, lng: 141.3545, englishName: 'Sapporo' } },
  { keywords: ['冲绳', '那霸', 'okinawa'], anchor: { countryCode: 'JP', lat: 26.2124, lng: 127.6809, englishName: 'Okinawa' } },
  { keywords: ['福冈', '九州', 'fukuoka'], anchor: { countryCode: 'JP', lat: 33.5902, lng: 130.4017, englishName: 'Fukuoka' } },
  { keywords: ['日本', 'japan'], anchor: { countryCode: 'JP', lat: 35.6812, lng: 139.7671, englishName: 'Japan' } },
  { keywords: ['首尔', 'seoul', '韩国', 'korea'], anchor: { countryCode: 'KR', lat: 37.5665, lng: 126.9780, englishName: 'Seoul' } },
  { keywords: ['济州', 'jeju'], anchor: { countryCode: 'KR', lat: 33.4996, lng: 126.5312, englishName: 'Jeju' } },
  { keywords: ['釜山', 'busan'], anchor: { countryCode: 'KR', lat: 35.1796, lng: 129.0756, englishName: 'Busan' } },
  { keywords: ['曼谷', 'bangkok', '泰国', 'thailand'], anchor: { countryCode: 'TH', lat: 13.7563, lng: 100.5018, englishName: 'Bangkok' } },
  { keywords: ['清迈', 'chiang mai'], anchor: { countryCode: 'TH', lat: 18.7883, lng: 98.9853, englishName: 'Chiang Mai' } },
  { keywords: ['普吉', 'phuket'], anchor: { countryCode: 'TH', lat: 7.8804, lng: 98.3923, englishName: 'Phuket' } },
  { keywords: ['新加坡', 'singapore'], anchor: { countryCode: 'SG', lat: 1.3521, lng: 103.8198, englishName: 'Singapore' } },
  { keywords: ['吉隆坡', '马来西亚', 'malaysia'], anchor: { countryCode: 'MY', lat: 3.1390, lng: 101.6869, englishName: 'Kuala Lumpur' } },
  { keywords: ['巴厘', 'bali', '印尼'], anchor: { countryCode: 'ID', lat: -8.4095, lng: 115.1889, englishName: 'Bali' } },
  { keywords: ['巴黎', 'paris', '南法', '法国', 'france'], anchor: { countryCode: 'FR', lat: 48.8566, lng: 2.3522, englishName: 'Paris' } },
  { keywords: ['伦敦', 'london', '英国', 'uk'], anchor: { countryCode: 'GB', lat: 51.5072, lng: -0.1276, englishName: 'London' } },
  { keywords: ['罗马', 'rome', '意大利', 'italy', '威尼斯', '佛罗伦萨', '米兰'], anchor: { countryCode: 'IT', lat: 41.9028, lng: 12.4964, englishName: 'Rome' } },
  { keywords: ['瑞士', '苏黎世', '因特拉肯', 'switzerland'], anchor: { countryCode: 'CH', lat: 46.8182, lng: 8.2275, englishName: 'Switzerland' } },
  { keywords: ['纽约', 'new york', '美国', 'usa'], anchor: { countryCode: 'US', lat: 40.7128, lng: -74.0060, englishName: 'New York' } },
  { keywords: ['洛杉矶', 'los angeles', '旧金山'], anchor: { countryCode: 'US', lat: 34.0522, lng: -118.2437, englishName: 'Los Angeles' } },
  { keywords: ['悉尼', 'sydney', '墨尔本', '澳大利亚', '澳洲'], anchor: { countryCode: 'AU', lat: -33.8688, lng: 151.2093, englishName: 'Sydney' } },
  { keywords: ['香港', 'hong kong'], anchor: { countryCode: 'HK', lat: 22.3193, lng: 114.1694, englishName: 'Hong Kong' } },
  { keywords: ['澳门', 'macau'], anchor: { countryCode: 'MO', lat: 22.1987, lng: 113.5439, englishName: 'Macau' } },
  { keywords: ['台北', '台湾', 'taipei'], anchor: { countryCode: 'TW', lat: 25.0330, lng: 121.5654, englishName: 'Taipei' } },
  { keywords: ['大理', '洱海'], anchor: { countryCode: 'CN', lat: 25.6065, lng: 100.2676, englishName: 'Dali' } },
  { keywords: ['丽江', '玉龙雪山'], anchor: { countryCode: 'CN', lat: 26.8550, lng: 100.2278, englishName: 'Lijiang' } },
  { keywords: ['云南', '昆明'], anchor: { countryCode: 'CN', lat: 25.0389, lng: 102.7183, englishName: 'Kunming' } },
  { keywords: ['成都', '九寨沟', '川西', '四川'], anchor: { countryCode: 'CN', lat: 30.5728, lng: 104.0668, englishName: 'Chengdu' } },
  { keywords: ['阿勒泰', '伊犁', '新疆', '乌鲁木齐'], anchor: { countryCode: 'CN', lat: 43.8256, lng: 87.6168, englishName: 'Xinjiang' } },
  { keywords: ['北京', 'beijing'], anchor: { countryCode: 'CN', lat: 39.9042, lng: 116.4074, englishName: 'Beijing' } },
  { keywords: ['上海', 'shanghai'], anchor: { countryCode: 'CN', lat: 31.2304, lng: 121.4737, englishName: 'Shanghai' } },
  { keywords: ['杭州', 'hangzhou'], anchor: { countryCode: 'CN', lat: 30.2741, lng: 120.1551, englishName: 'Hangzhou' } },
  { keywords: ['西安', 'xian'], anchor: { countryCode: 'CN', lat: 34.3416, lng: 108.9398, englishName: 'Xian' } },
  { keywords: ['重庆', 'chongqing'], anchor: { countryCode: 'CN', lat: 29.5630, lng: 106.5516, englishName: 'Chongqing' } },
  { keywords: ['三亚', '海南', 'sanya'], anchor: { countryCode: 'CN', lat: 18.2528, lng: 109.5119, englishName: 'Sanya' } },
  { keywords: ['广州', '深圳', 'guangzhou', 'shenzhen'], anchor: { countryCode: 'CN', lat: 23.1291, lng: 113.2644, englishName: 'Guangzhou' } },
  { keywords: ['西藏', '拉萨', 'lhasa'], anchor: { countryCode: 'CN', lat: 29.6500, lng: 91.1000, englishName: 'Lhasa' } },
]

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

function matchKnownAnchor(text: string): DestinationAnchor | null {
  const lower = text.toLowerCase()
  for (const item of KNOWN_DESTINATION_ANCHORS) {
    if (item.keywords.some(k => lower.includes(k)))
      return item.anchor
  }
  return null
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

async function resolveDestinationAnchor(near: string): Promise<DestinationAnchor | null> {
  const cleaned = near.trim()
  if (!cleaned)
    return null

  const known = matchKnownAnchor(cleaned)
  if (known)
    return known

  const cacheKey = cleaned.toLowerCase()
  const cached = getCached(anchorCache, cacheKey)
  if (cached !== null)
    return cached

  const primary = cleaned.split(/[·,，/、\s]+/).map(s => s.trim()).filter(Boolean)[0] || cleaned
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('q', primary)
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('limit', '1')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('accept-language', 'zh-CN,zh,en')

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
      return null
    const rows = (await res.json()) as NominatimItem[]
    const first = rows[0]
    if (!first)
      return null
    const lat = Number(first.lat)
    const lng = Number(first.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lng))
      return null
    const anchor: DestinationAnchor = {
      countryCode: (first.address?.country_code || '').toUpperCase(),
      lat,
      lng,
      englishName: primary,
    }
    setCached(anchorCache, cacheKey, anchor, 24 * 60 * 60 * 1000, 200)
    return anchor
  }
  catch {
    return null
  }
  finally {
    clearTimeout(timer)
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

  const primaryNear = near.split(/[·,，/、\s]+/).map(s => s.trim()).filter(Boolean)[0] || ''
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
