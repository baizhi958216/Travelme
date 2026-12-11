import type { DestinationMetaDTO, DestinationPhotoDTO, TripScope } from '@travelme/shared'

export interface DestinationAnchor {
  countryCode: string
  lat: number
  lng: number
  displayName: string
}

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const anchorCache = new Map<string, CacheEntry<DestinationAnchor | null>>()
const photoCache = new Map<string, CacheEntry<DestinationPhotoDTO>>()

function getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const hit = cache.get(key)
  if (!hit)
    return undefined
  if (Date.now() > hit.expiresAt) {
    cache.delete(key)
    return undefined
  }
  return hit.value
}

function setCached<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number, maxSize: number) {
  if (cache.size >= maxSize) {
    const firstKey = cache.keys().next().value
    if (firstKey !== undefined)
      cache.delete(firstKey)
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs })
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

/**
 * Standard ISO 3166-1 alpha-2 country code -> currency & primary timezone.
 */
const COUNTRY_DEFAULTS: Record<string, { currency: string, timezone: string, scope: TripScope }> = {
  CN: { currency: 'CNY', timezone: 'Asia/Shanghai', scope: 'domestic' },
  HK: { currency: 'HKD', timezone: 'Asia/Hong_Kong', scope: 'domestic' },
  MO: { currency: 'MOP', timezone: 'Asia/Macau', scope: 'domestic' },
  TW: { currency: 'TWD', timezone: 'Asia/Taipei', scope: 'domestic' },
  JP: { currency: 'JPY', timezone: 'Asia/Tokyo', scope: 'international' },
  KR: { currency: 'KRW', timezone: 'Asia/Seoul', scope: 'international' },
  TH: { currency: 'THB', timezone: 'Asia/Bangkok', scope: 'international' },
  SG: { currency: 'SGD', timezone: 'Asia/Singapore', scope: 'international' },
  MY: { currency: 'MYR', timezone: 'Asia/Kuala_Lumpur', scope: 'international' },
  VN: { currency: 'VND', timezone: 'Asia/Ho_Chi_Minh', scope: 'international' },
  ID: { currency: 'IDR', timezone: 'Asia/Jakarta', scope: 'international' },
  PH: { currency: 'PHP', timezone: 'Asia/Manila', scope: 'international' },
  AE: { currency: 'AED', timezone: 'Asia/Dubai', scope: 'international' },
  GB: { currency: 'GBP', timezone: 'Europe/London', scope: 'international' },
  CH: { currency: 'CHF', timezone: 'Europe/Zurich', scope: 'international' },
  US: { currency: 'USD', timezone: 'America/New_York', scope: 'international' },
  CA: { currency: 'CAD', timezone: 'America/Toronto', scope: 'international' },
  AU: { currency: 'AUD', timezone: 'Australia/Sydney', scope: 'international' },
  NZ: { currency: 'NZD', timezone: 'Pacific/Auckland', scope: 'international' },
  FR: { currency: 'EUR', timezone: 'Europe/Paris', scope: 'international' },
  DE: { currency: 'EUR', timezone: 'Europe/Berlin', scope: 'international' },
  IT: { currency: 'EUR', timezone: 'Europe/Rome', scope: 'international' },
  ES: { currency: 'EUR', timezone: 'Europe/Madrid', scope: 'international' },
  PT: { currency: 'EUR', timezone: 'Europe/Lisbon', scope: 'international' },
  NL: { currency: 'EUR', timezone: 'Europe/Amsterdam', scope: 'international' },
  BE: { currency: 'EUR', timezone: 'Europe/Brussels', scope: 'international' },
  AT: { currency: 'EUR', timezone: 'Europe/Vienna', scope: 'international' },
  GR: { currency: 'EUR', timezone: 'Europe/Athens', scope: 'international' },
  FI: { currency: 'EUR', timezone: 'Europe/Helsinki', scope: 'international' },
  IE: { currency: 'EUR', timezone: 'Europe/Dublin', scope: 'international' },
  HR: { currency: 'EUR', timezone: 'Europe/Zagreb', scope: 'international' },
  IS: { currency: 'EUR', timezone: 'Atlantic/Reykjavik', scope: 'international' },
  NO: { currency: 'EUR', timezone: 'Europe/Oslo', scope: 'international' },
  SE: { currency: 'EUR', timezone: 'Europe/Stockholm', scope: 'international' },
  DK: { currency: 'EUR', timezone: 'Europe/Copenhagen', scope: 'international' },
  CZ: { currency: 'EUR', timezone: 'Europe/Prague', scope: 'international' },
  HU: { currency: 'EUR', timezone: 'Europe/Budapest', scope: 'international' },
  PL: { currency: 'EUR', timezone: 'Europe/Warsaw', scope: 'international' },
  TR: { currency: 'EUR', timezone: 'Europe/Istanbul', scope: 'international' },
  EG: { currency: 'USD', timezone: 'Africa/Cairo', scope: 'international' },
  MA: { currency: 'EUR', timezone: 'Africa/Casablanca', scope: 'international' },
  MX: { currency: 'USD', timezone: 'America/Mexico_City', scope: 'international' },
}

export function extractPrimaryDestinationTokens(text: string): string[] {
  const cleaned = text.trim()
  if (!cleaned)
    return []
  const parts = cleaned
    .split(/[·•,，/、|\s]+/)
    .map(s => s.trim())
    .filter(Boolean)
  const unique: string[] = []
  for (const p of parts) {
    if (!unique.includes(p))
      unique.push(p)
  }
  if (!unique.includes(cleaned))
    unique.push(cleaned)
  return unique
}

async function queryNominatimSingle(query: string): Promise<DestinationAnchor | null> {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('q', query)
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
    return {
      countryCode: (first.address?.country_code || '').toUpperCase(),
      lat,
      lng,
      displayName: (first.name || first.display_name || query).trim(),
    }
  }
  catch {
    return null
  }
  finally {
    clearTimeout(timer)
  }
}

/**
 * Dynamically resolve geographic anchor (lat/lng/countryCode) for any destination worldwide
 * using OpenStreetMap Nominatim with 24h in-memory caching.
 */
export async function resolveDestinationAnchor(destination: string): Promise<DestinationAnchor | null> {
  const cleaned = destination.trim()
  if (!cleaned)
    return null

  const cacheKey = cleaned.toLowerCase()
  const cached = getCached(anchorCache, cacheKey)
  if (cached !== undefined)
    return cached

  const tokens = extractPrimaryDestinationTokens(cleaned)
  let resolved: DestinationAnchor | null = null
  for (const token of tokens.slice(0, 2)) {
    resolved = await queryNominatimSingle(token)
    if (resolved)
      break
  }

  setCached(anchorCache, cacheKey, resolved, resolved ? 24 * 60 * 60 * 1000 : 10 * 60 * 1000, 300)
  return resolved
}

export async function resolveDestinationMeta(destination: string): Promise<DestinationMetaDTO | null> {
  const anchor = await resolveDestinationAnchor(destination)
  if (!anchor || !anchor.countryCode)
    return null

  const cc = anchor.countryCode.toUpperCase()
  const known = COUNTRY_DEFAULTS[cc]
  if (known) {
    return {
      scope: known.scope,
      countryCode: cc,
      baseCurrency: known.currency,
      timezone: known.timezone,
      lat: anchor.lat,
      lng: anchor.lng,
    }
  }

  // Approximate timezone offset from longitude for uncovered countries
  const offsetHours = Math.round(anchor.lng / 15)
  const tzSign = offsetHours >= 0 ? '-' : '+'
  const timezone = offsetHours === 0 ? 'UTC' : `Etc/GMT${tzSign}${Math.abs(offsetHours)}`

  return {
    scope: 'international',
    countryCode: cc,
    baseCurrency: 'USD',
    timezone,
    lat: anchor.lat,
    lng: anchor.lng,
  }
}

const BAD_PHOTO_PATTERN = /flag|map|locator|coat[_ ]of[_ ]arms|emblem|seal|logo|diagram|icon|blank|stub|\.svg$/i

function isAcceptableScenicPhoto(url: string, width?: number, height?: number): boolean {
  if (!url || BAD_PHOTO_PATTERN.test(url))
    return false
  if (width && height && width < height * 0.75)
    return false
  return true
}

async function fetchUnsplashPhoto(query: string): Promise<DestinationPhotoDTO | null> {
  const accessKey = (process.env.UNSPLASH_ACCESS_KEY || '').trim()
  if (!accessKey)
    return null

  const url = new URL('https://api.unsplash.com/search/photos')
  url.searchParams.set('query', `${query} travel landscape`)
  url.searchParams.set('orientation', 'landscape')
  url.searchParams.set('per_page', '1')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    })
    if (!res.ok)
      return null
    const data = (await res.json()) as {
      results?: Array<{
        urls?: { regular?: string }
        user?: { name?: string }
      }>
    }
    const first = data.results?.[0]
    const photoUrl = first?.urls?.regular
    if (!photoUrl)
      return null
    return {
      url: photoUrl,
      source: 'unsplash',
      attribution: first.user?.name ? `Photo by ${first.user.name} on Unsplash` : 'Unsplash',
    }
  }
  catch {
    return null
  }
  finally {
    clearTimeout(timer)
  }
}

interface WikiQueryResponse {
  query?: {
    pages?: Record<string, {
      title?: string
      index?: number
      thumbnail?: {
        source?: string
        width?: number
        height?: number
      }
    }>
  }
}

async function fetchWikipediaPhoto(query: string, lang: 'zh' | 'en'): Promise<DestinationPhotoDTO | null> {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`)
  url.searchParams.set('action', 'query')
  url.searchParams.set('generator', 'search')
  url.searchParams.set('gsrsearch', query)
  url.searchParams.set('gsrlimit', '5')
  url.searchParams.set('prop', 'pageimages')
  url.searchParams.set('piprop', 'thumbnail')
  url.searchParams.set('pithumbsize', '1280')
  url.searchParams.set('format', 'json')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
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
    const data = (await res.json()) as WikiQueryResponse
    const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    for (const page of pages) {
      const thumb = page.thumbnail
      if (thumb?.source && isAcceptableScenicPhoto(thumb.source, thumb.width, thumb.height)) {
        return {
          url: thumb.source,
          source: 'wikimedia',
          attribution: page.title ? `Wikimedia · ${page.title}` : 'Wikimedia Commons',
        }
      }
    }
    return null
  }
  catch {
    return null
  }
  finally {
    clearTimeout(timer)
  }
}

/**
 * Dynamically resolve a real destination cover photo (Unsplash when configured, otherwise Wikimedia).
 */
export async function resolveDestinationPhoto(destination: string): Promise<DestinationPhotoDTO> {
  const cleaned = destination.trim()
  if (!cleaned)
    return { url: '', source: 'fallback' }

  const cacheKey = cleaned.toLowerCase()
  const cached = getCached(photoCache, cacheKey)
  if (cached !== undefined)
    return cached

  const tokens = extractPrimaryDestinationTokens(cleaned)
  const primary = tokens[0] || cleaned

  // 1. Prefer Unsplash when UNSPLASH_ACCESS_KEY is configured
  const unsplash = await fetchUnsplashPhoto(primary)
  if (unsplash) {
    setCached(photoCache, cacheKey, unsplash, 24 * 60 * 60 * 1000, 300)
    return unsplash
  }

  // 2. Zero-config dynamic lookup via Wikipedia / Wikimedia Commons
  for (const token of tokens.slice(0, 2)) {
    const zhPhoto = await fetchWikipediaPhoto(token, 'zh')
    if (zhPhoto) {
      setCached(photoCache, cacheKey, zhPhoto, 24 * 60 * 60 * 1000, 300)
      return zhPhoto
    }
    const enPhoto = await fetchWikipediaPhoto(token, 'en')
    if (enPhoto) {
      setCached(photoCache, cacheKey, enPhoto, 24 * 60 * 60 * 1000, 300)
      return enPhoto
    }
  }

  const fallback: DestinationPhotoDTO = { url: '', source: 'fallback' }
  setCached(photoCache, cacheKey, fallback, 30 * 60 * 1000, 300)
  return fallback
}
