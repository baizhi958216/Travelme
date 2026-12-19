import type { PlaceSearchResultDTO, TransitMode } from '@travelme/shared'
import { api } from '@travelme/client-core'

const GOOGLE_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()

let loaderPromise: Promise<typeof google.maps | null> | null = null
let placesContainer: HTMLDivElement | null = null

export interface GoogleRouteInfo {
  path: Array<{ lat: number, lng: number }>
  distanceMeters: number
  distanceText: string
  durationSeconds: number
  durationText: string
  transitSummary: string
  lineColor?: string
  resolvedMode: TransitMode
}

const routeCache = new Map<string, GoogleRouteInfo>()

export function hasGoogleMapsKey(): boolean {
  return Boolean(GOOGLE_MAPS_KEY)
}

export function loadGoogleMaps(): Promise<typeof google.maps | null> {
  if (!GOOGLE_MAPS_KEY)
    return Promise.resolve(null)
  if (typeof window === 'undefined')
    return Promise.resolve(null)
  if (window.google?.maps?.Map && window.google?.maps?.places)
    return Promise.resolve(window.google.maps)
  if (loaderPromise)
    return loaderPromise

  loaderPromise = new Promise((resolve) => {
    const callbackName = '__travelmeInitGoogleMaps'
    const win = window as unknown as Record<string, unknown>

    const timeout = window.setTimeout(() => {
      resolve(null)
    }, 10000)

    win[callbackName] = () => {
      window.clearTimeout(timeout)
      delete win[callbackName]
      if (window.google?.maps)
        resolve(window.google.maps)
      else
        resolve(null)
    }

    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&libraries=places,geometry&language=zh-CN&callback=${callbackName}`
    script.async = true
    script.defer = true
    script.onerror = () => {
      window.clearTimeout(timeout)
      delete win[callbackName]
      resolve(null)
    }
    document.head.appendChild(script)
  })

  return loaderPromise
}

function getPlacesService(gmaps: typeof google.maps): google.maps.places.PlacesService | null {
  if (!gmaps.places?.PlacesService)
    return null
  if (!placesContainer)
    placesContainer = document.createElement('div')
  return new gmaps.places.PlacesService(placesContainer)
}

async function searchWithGooglePlaceNew(
  gmaps: typeof google.maps,
  query: string,
): Promise<PlaceSearchResultDTO[] | null> {
  const placesNs = gmaps.places as unknown as {
    Place?: {
      searchByText?: (req: {
        textQuery: string
        fields: string[]
        maxResultCount?: number
        language?: string
      }) => Promise<{ places?: Array<{ displayName?: string, formattedAddress?: string, location?: google.maps.LatLng }> }>
    }
  }
  if (!placesNs?.Place?.searchByText)
    return null

  try {
    const { places } = await placesNs.Place.searchByText({
      textQuery: query,
      fields: ['displayName', 'formattedAddress', 'location'],
      maxResultCount: 6,
      language: 'zh-CN',
    })
    if (!places?.length)
      return []
    return places
      .map((p) => {
        if (!p.location)
          return null
        const name = (p.displayName || '').trim()
        const address = (p.formattedAddress || '').trim()
        if (!name)
          return null
        return {
          name,
          displayName: address ? `${name}, ${address}` : name,
          address,
          lat: p.location.lat(),
          lng: p.location.lng(),
        }
      })
      .filter((x): x is PlaceSearchResultDTO => x !== null)
  }
  catch {
    return null
  }
}

async function searchWithGoogleGeocoder(
  gmaps: typeof google.maps,
  query: string,
  region?: string,
): Promise<PlaceSearchResultDTO[] | null> {
  if (!gmaps.Geocoder)
    return null
  const geocoder = new gmaps.Geocoder()
  return new Promise((resolve) => {
    geocoder.geocode(
      {
        address: query,
        ...(region && /^[A-Z]{2}$/i.test(region) ? { region: region.toLowerCase() } : {}),
      },
      (results, status) => {
        if (status !== gmaps.GeocoderStatus.OK || !results?.length) {
          resolve(null)
          return
        }
        const mapped = results
          .slice(0, 5)
          .map((r) => {
            const loc = r.geometry?.location
            if (!loc)
              return null
            const address = (r.formatted_address || '').trim()
            const firstPart = r.address_components?.[0]?.long_name || address.split(/[,，]/)[0] || query
            return {
              name: firstPart.trim(),
              displayName: address || firstPart.trim(),
              address,
              lat: loc.lat(),
              lng: loc.lng(),
            }
          })
          .filter((x): x is PlaceSearchResultDTO => x !== null)
        resolve(mapped)
      },
    )
  })
}

export async function searchPlacesWithGoogle(
  query: string,
  options?: { near?: string, countryCode?: string },
): Promise<PlaceSearchResultDTO[] | null> {
  const gmaps = await loadGoogleMaps()
  if (!gmaps)
    return null

  const nearPrefix = (options?.near || '').split(/[·,，/、\s]+/).map(s => s.trim()).filter(Boolean)[0] || ''
  const fullQuery = nearPrefix && !query.toLowerCase().includes(nearPrefix.toLowerCase())
    ? `${nearPrefix} ${query}`
    : query

  // 1. Try Places API (New) first
  const newRes = await searchWithGooglePlaceNew(gmaps, fullQuery)
  if (newRes && newRes.length > 0)
    return newRes

  // 2. Try Legacy PlacesService.textSearch
  const service = getPlacesService(gmaps)
  if (service) {
    const legacyRes = await new Promise<PlaceSearchResultDTO[] | null>((resolve) => {
      service.textSearch({ query: fullQuery }, (results, status) => {
        if (status === gmaps.places.PlacesServiceStatus.OK && results?.length) {
          resolve(mapGooglePlaces(results))
          return
        }
        resolve(null)
      })
    })
    if (legacyRes && legacyRes.length > 0)
      return legacyRes
  }

  // 3. Fallback to Google Geocoder (enabled on most Maps JS keys)
  const geoRes = await searchWithGoogleGeocoder(gmaps, fullQuery, options?.countryCode)
  if (geoRes && geoRes.length > 0)
    return geoRes

  return []
}

export async function searchPlacesSmart(
  query: string,
  options?: { near?: string, countryCode?: string },
): Promise<PlaceSearchResultDTO[]> {
  if (hasGoogleMapsKey()) {
    try {
      const googleRes = await searchPlacesWithGoogle(query, options)
      if (googleRes && googleRes.length > 0)
        return googleRes
    }
    catch {
      // fall through to backend geo-fenced search
    }
  }
  const res = await api.searchPlaces(query, options)
  return res.results
}

function mapGooglePlaces(results: google.maps.places.PlaceResult[]): PlaceSearchResultDTO[] {
  return results
    .slice(0, 6)
    .map((r) => {
      const loc = r.geometry?.location
      if (!loc)
        return null
      const name = (r.name || '').trim()
      const address = (r.formatted_address || '').trim()
      if (!name)
        return null
      return {
        name,
        displayName: address ? `${name}, ${address}` : name,
        address,
        lat: loc.lat(),
        lng: loc.lng(),
      }
    })
    .filter((x): x is PlaceSearchResultDTO => x !== null)
}

function extractTransitSummary(leg: google.maps.DirectionsLeg): { summary: string, color?: string } {
  const transitParts: string[] = []
  let firstColor: string | undefined

  for (const step of leg.steps || []) {
    const details = step.transit
    if (!details)
      continue
    const lineName = details.line?.short_name || details.line?.name || ''
    const dep = details.departure_stop?.name || ''
    const arr = details.arrival_stop?.name || ''
    const stops = details.num_stops ? `${details.num_stops}站` : ''
    if (!firstColor && details.line?.color)
      firstColor = details.line.color

    if (lineName) {
      const stopDesc = dep && arr
        ? `(${dep}→${arr}${stops ? `, ${stops}` : ''})`
        : stops
          ? `(${stops})`
          : ''
      transitParts.push(`${lineName}${stopDesc}`)
    }
  }

  return {
    summary: transitParts.join(' → '),
    color: firstColor,
  }
}

async function requestDirectionsOnce(
  gmaps: typeof google.maps,
  service: google.maps.DirectionsService,
  from: { lat: number, lng: number },
  to: { lat: number, lng: number },
  travelMode: google.maps.TravelMode,
  transitModes?: google.maps.TransitMode[],
): Promise<google.maps.DirectionsResult | null> {
  return new Promise((resolve) => {
    const req: google.maps.DirectionsRequest = {
      origin: from,
      destination: to,
      travelMode,
      ...(travelMode === gmaps.TravelMode.TRANSIT && transitModes?.length
        ? { transitOptions: { modes: transitModes } }
        : {}),
    }
    service.route(req, (result, status) => {
      if (status === gmaps.DirectionsStatus.OK && result?.routes?.length)
        resolve(result)
      else
        resolve(null)
    })
  })
}

export async function getGoogleDirections(
  from: { lat: number, lng: number },
  to: { lat: number, lng: number },
  mode: TransitMode,
): Promise<GoogleRouteInfo | null> {
  const gmaps = await loadGoogleMaps()
  if (!gmaps)
    return null

  const cacheKey = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}:${mode}`
  const cached = routeCache.get(cacheKey)
  if (cached)
    return cached

  const service = new gmaps.DirectionsService()

  let travelMode = gmaps.TravelMode.TRANSIT
  let transitModes: google.maps.TransitMode[] | undefined

  if (mode === 'walk') {
    travelMode = gmaps.TravelMode.WALKING
  }
  else if (mode === 'taxi' || mode === 'drive') {
    travelMode = gmaps.TravelMode.DRIVING
  }
  else if (mode === 'subway') {
    travelMode = gmaps.TravelMode.TRANSIT
    transitModes = [gmaps.TransitMode.SUBWAY, gmaps.TransitMode.RAIL]
  }
  else if (mode === 'bus') {
    travelMode = gmaps.TravelMode.TRANSIT
    transitModes = [gmaps.TransitMode.BUS]
  }
  else if (mode === 'train') {
    travelMode = gmaps.TravelMode.TRANSIT
    transitModes = [gmaps.TransitMode.TRAIN, gmaps.TransitMode.RAIL]
  }

  let result = await requestDirectionsOnce(gmaps, service, from, to, travelMode, transitModes)
  let resolvedMode: TransitMode = mode === 'none' ? 'subway' : mode

  // If specific transit mode returned no route, retry generic TRANSIT then WALKING
  if (!result && travelMode === gmaps.TravelMode.TRANSIT && transitModes)
    result = await requestDirectionsOnce(gmaps, service, from, to, gmaps.TravelMode.TRANSIT)

  if (!result && travelMode !== gmaps.TravelMode.WALKING) {
    result = await requestDirectionsOnce(gmaps, service, from, to, gmaps.TravelMode.WALKING)
    if (result)
      resolvedMode = 'walk'
  }

  const route = result?.routes?.[0]
  const leg = route?.legs?.[0]
  if (!route || !leg)
    return null

  const path = (route.overview_path || []).map(p => ({ lat: p.lat(), lng: p.lng() }))
  if (path.length < 2)
    return null

  const { summary, color } = extractTransitSummary(leg)
  const info: GoogleRouteInfo = {
    path,
    distanceMeters: leg.distance?.value ?? 0,
    distanceText: leg.distance?.text ?? '',
    durationSeconds: leg.duration?.value ?? 0,
    durationText: leg.duration?.text ?? '',
    transitSummary: summary,
    lineColor: color,
    resolvedMode: summary ? resolvedMode : (travelMode === gmaps.TravelMode.WALKING ? 'walk' : resolvedMode),
  }

  routeCache.set(cacheKey, info)
  return info
}
