import type { ItineraryItemDTO, RouteSegmentDTO, TransitMode, TripDetailDTO } from '@travelme/shared'
import { buildMapUrl, wgs84ToGcj02 } from '@travelme/shared'
import L from 'leaflet'
import { Crosshair, Layers, Loader2, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../lib/api'
import { formatDistance, getDayColor, TRANSIT_META } from '../../lib/constants'
import { hasGoogleMapsKey } from '../../lib/googleMaps'
import { GoogleItineraryMap } from './GoogleItineraryMap'

interface ItineraryMapProps {
  trip: TripDetailDTO
  activeDay: number | 'all'
  onChangeActiveDay: (day: number | 'all') => void
  focusedItemId: string | null
  onSelectItem: (item: ItineraryItemDTO) => void
  onBatchGeocode: () => Promise<void>
  geocoding: boolean
}

type TileStyle = 'osm' | 'amap'

interface RouteLeg {
  key: string
  dayIndex: number
  from: ItineraryItemDTO
  to: ItineraryItemDTO
  mode: TransitMode
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function normalizeMode(mode?: TransitMode | string): TransitMode {
  if (mode && mode in TRANSIT_META)
    return mode as TransitMode
  return 'none'
}

function buildRouteBadgeLabel(toItem: ItineraryItemDTO, segment?: RouteSegmentDTO): string {
  const mode = normalizeMode(toItem.transitMode)
  const meta = TRANSIT_META[mode]
  const detail = (toItem.transitDetail || '').trim()
  const duration = (toItem.transitDuration || '').trim()
    || (segment && segment.durationSeconds > 0 ? `${Math.max(1, Math.round(segment.durationSeconds / 60))}分钟` : '')
  const dist = segment ? formatDistance(segment.distanceMeters) : ''

  if (detail) {
    const shortDetail = detail.length > 14 ? `${detail.slice(0, 14)}…` : detail
    return `${meta.emoji} ${shortDetail}${duration ? ` · ${duration}` : ''}`
  }

  const modeText = mode === 'none' ? '路线' : meta.shortLabel
  const suffix = [dist, duration].filter(Boolean).join(' · ')
  return `${meta.emoji} ${modeText}${suffix ? ` ${suffix}` : ''}`
}

export function ItineraryMap(props: ItineraryMapProps) {
  const [engine, setEngine] = useState<'google' | 'leaflet'>(() => (hasGoogleMapsKey() ? 'google' : 'leaflet'))

  if (engine === 'google') {
    return (
      <GoogleItineraryMap
        {...props}
        onSwitchToLeaflet={() => setEngine('leaflet')}
      />
    )
  }

  return (
    <LeafletItineraryMap
      {...props}
      canSwitchToGoogle={hasGoogleMapsKey()}
      onSwitchToGoogle={() => setEngine('google')}
    />
  )
}

function LeafletItineraryMap({
  trip,
  activeDay,
  onChangeActiveDay,
  focusedItemId,
  onSelectItem,
  onBatchGeocode,
  geocoding,
  canSwitchToGoogle,
  onSwitchToGoogle,
}: ItineraryMapProps & { canSwitchToGoogle: boolean, onSwitchToGoogle: () => void }) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const tileLayerRef = useRef<L.TileLayer | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map())
  const routeCacheRef = useRef<Map<string, RouteSegmentDTO>>(new Map())

  const [tileStyle, setTileStyle] = useState<TileStyle>(trip.scope === 'domestic' ? 'amap' : 'osm')
  const [routeSegments, setRouteSegments] = useState<Record<string, RouteSegmentDTO>>({})
  const [loadingRoutes, setLoadingRoutes] = useState(false)
  const [fallbackCenter, setFallbackCenter] = useState<[number, number] | null>(null)

  const toMapCoord = useCallback((lat: number, lng: number): [number, number] => {
    if (tileStyle === 'amap') {
      const gcj = wgs84ToGcj02(lat, lng)
      return [gcj.lat, gcj.lng]
    }
    return [lat, lng]
  }, [tileStyle])

  // Group and sort items by day
  const groupedItems = useMemo(() => {
    const map = new Map<number, ItineraryItemDTO[]>()
    for (const item of trip.items) {
      if (activeDay !== 'all' && item.dayIndex !== activeDay)
        continue
      const list = map.get(item.dayIndex) ?? []
      list.push(item)
      map.set(item.dayIndex, list)
    }
    for (const list of map.values())
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime))
    return map
  }, [trip.items, activeDay])

  const plottedItems = useMemo(() => {
    const list: Array<{ item: ItineraryItemDTO, stopNumber: number }> = []
    const sortedDays = Array.from(groupedItems.keys()).sort((a, b) => a - b)
    for (const dayIdx of sortedDays) {
      const items = groupedItems.get(dayIdx) ?? []
      items.forEach((item, idx) => {
        if (item.lat != null && item.lng != null)
          list.push({ item, stopNumber: idx + 1 })
      })
    }
    return list
  }, [groupedItems])

  const unlocatedCount = useMemo(() => {
    return trip.items.filter(
      i => (activeDay === 'all' || i.dayIndex === activeDay)
        && (i.lat == null || i.lng == null)
        && Boolean(i.locationName.trim() || i.title.trim()),
    ).length
  }, [trip.items, activeDay])

  const routeLegs = useMemo<RouteLeg[]>(() => {
    const legs: RouteLeg[] = []
    const sortedDays = Array.from(groupedItems.keys()).sort((a, b) => a - b)
    for (const dayIdx of sortedDays) {
      const located = (groupedItems.get(dayIdx) ?? []).filter(i => i.lat != null && i.lng != null)
      for (let i = 1; i < located.length; i++) {
        const from = located[i - 1]
        const to = located[i]
        const mode = normalizeMode(to.transitMode)
        const key = `${from.id}:${to.id}:${from.lat?.toFixed(4)},${from.lng?.toFixed(4)}->${to.lat?.toFixed(4)},${to.lng?.toFixed(4)}:${mode}`
        legs.push({ key, dayIndex: dayIdx, from, to, mode })
      }
    }
    return legs
  }, [groupedItems])

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current)
      return

    const map = L.map(mapContainerRef.current, {
      center: [35.6812, 139.7671],
      zoom: 12,
      zoomControl: false,
    })

    L.control.zoom({ position: 'bottomright' }).addTo(map)

    const group = L.layerGroup().addTo(map)
    mapRef.current = map
    layerGroupRef.current = group

    const ro = new ResizeObserver(() => {
      map.invalidateSize()
    })
    ro.observe(mapContainerRef.current)

    return () => {
      ro.disconnect()
      map.remove()
      mapRef.current = null
      tileLayerRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  // Switch tile layer cleanly (100% watermark-free, no API key required)
  useEffect(() => {
    const map = mapRef.current
    if (!map)
      return
    if (tileLayerRef.current)
      tileLayerRef.current.remove()

    const layer = tileStyle === 'amap'
      ? L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
          subdomains: ['1', '2', '3', '4'],
          attribution: '&copy; 高德地图',
          maxZoom: 18,
        })
      : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 19,
        })

    layer.addTo(map)
    tileLayerRef.current = layer
  }, [tileStyle])

  // Center on trip destination when no items are plotted yet
  useEffect(() => {
    if (plottedItems.length > 0 || fallbackCenter || !trip.destination)
      return
    let active = true
    api.searchPlaces(trip.destination, { countryCode: trip.countryCode })
      .then((res) => {
        if (!active || !res.results.length)
          return
        const first = res.results[0]
        setFallbackCenter([first.lat, first.lng])
        mapRef.current?.setView(toMapCoord(first.lat, first.lng), 12)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [plottedItems.length, fallbackCenter, trip.destination, trip.countryCode, toMapCoord])

  // Fetch route geometries for all visible legs
  useEffect(() => {
    const missing = routeLegs.filter(leg => !routeCacheRef.current.has(leg.key))
    if (missing.length === 0)
      return

    let cancelled = false
    setLoadingRoutes(true)
    Promise.all(
      missing.map(async (leg) => {
        try {
          const res = await api.getRouteSegment({
            from: { lat: leg.from.lat!, lng: leg.from.lng! },
            to: { lat: leg.to.lat!, lng: leg.to.lng! },
            mode: leg.mode,
          })
          routeCacheRef.current.set(leg.key, res.route)
          return [leg.key, res.route] as const
        }
        catch {
          return null
        }
      }),
    )
      .then((entries) => {
        if (cancelled)
          return
        const updates: Record<string, RouteSegmentDTO> = {}
        for (const entry of entries) {
          if (entry)
            updates[entry[0]] = entry[1]
        }
        if (Object.keys(updates).length > 0)
          setRouteSegments(prev => ({ ...prev, ...updates }))
      })
      .finally(() => {
        if (!cancelled)
          setLoadingRoutes(false)
      })

    return () => {
      cancelled = true
    }
  }, [routeLegs])

  const fitAllBounds = useCallback(() => {
    const map = mapRef.current
    if (!map)
      return
    if (plottedItems.length === 1) {
      const { item } = plottedItems[0]
      map.setView(toMapCoord(item.lat!, item.lng!), 14, { animate: true })
      return
    }
    if (plottedItems.length > 1) {
      const bounds = L.latLngBounds(plottedItems.map(({ item }) => toMapCoord(item.lat!, item.lng!)))
      map.fitBounds(bounds, { padding: [54, 54], maxZoom: 15, animate: true })
    }
    else if (fallbackCenter) {
      map.setView(toMapCoord(fallbackCenter[0], fallbackCenter[1]), 12, { animate: true })
    }
  }, [plottedItems, fallbackCenter, toMapCoord])

  // Render markers and route polylines
  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    if (!map || !group)
      return

    group.clearLayers()
    markerMapRef.current.clear()

    // 1. Draw route polylines & midpoint transit badges
    for (const leg of routeLegs) {
      const segment = routeSegments[leg.key] ?? routeCacheRef.current.get(leg.key)
      const rawCoords: Array<[number, number]> = segment?.coordinates?.length
        ? segment.coordinates
        : [[leg.from.lat!, leg.from.lng!], [leg.to.lat!, leg.to.lng!]]
      const coords = rawCoords.map(([lat, lng]) => toMapCoord(lat, lng))

      const transitMeta = TRANSIT_META[leg.mode] ?? TRANSIT_META.none
      const lineColor = leg.mode === 'none' ? getDayColor(leg.dayIndex) : transitMeta.color

      L.polyline(coords, {
        color: '#FFFFFF',
        weight: 7,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group)

      L.polyline(coords, {
        color: lineColor,
        weight: 4,
        opacity: 0.95,
        dashArray: transitMeta.dashArray,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group)

      const midIdx = Math.floor(coords.length / 2)
      const midPoint = coords[midIdx] ?? coords[0]
      const badgeLabel = buildRouteBadgeLabel(leg.to, segment)
      const badgeIcon = L.divIcon({
        className: 'tm-route-badge-wrapper',
        html: `<div class="tm-route-badge" style="color:${lineColor};"><span class="tm-route-badge-dot" style="background:${lineColor};"></span><span style="color:#111111;">${escapeHtml(badgeLabel)}</span></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      })
      const badgeMarker = L.marker(midPoint, { icon: badgeIcon, zIndexOffset: 200 }).addTo(group)
      badgeMarker.on('click', () => onSelectItem(leg.to))
    }

    // 2. Draw numbered stop markers
    for (const { item, stopNumber } of plottedItems) {
      const dayColor = getDayColor(item.dayIndex)
      const isFocused = item.id === focusedItemId
      const icon = L.divIcon({
        className: 'tm-stop-pin-wrapper',
        html: `<div class="tm-stop-pin${isFocused ? ' is-active' : ''}" style="background:${dayColor};">${stopNumber}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -16],
      })

      const marker = L.marker(toMapCoord(item.lat!, item.lng!), {
        icon,
        zIndexOffset: isFocused ? 900 : 500 + stopNumber,
      }).addTo(group)

      const mode = normalizeMode(item.transitMode)
      const transitMeta = TRANSIT_META[mode]
      const transitHtml = (mode !== 'none' || item.transitDetail) && stopNumber > 1
        ? `<div style="margin-top:6px;padding:5px 8px;border-radius:10px;background:#F4F5F7;font-size:11px;color:#3F3F46;">
            <strong>${transitMeta.emoji} ${escapeHtml(transitMeta.shortLabel)}</strong>${item.transitDetail ? `：${escapeHtml(item.transitDetail)}` : ''}${item.transitDuration ? ` · ${escapeHtml(item.transitDuration)}` : ''}
          </div>`
        : ''

      const navUrl = buildMapUrl({
        scope: trip.scope,
        locationName: item.locationName || item.title,
        lat: item.lat,
        lng: item.lng,
      })

      marker.bindPopup(`
        <div style="min-width:185px;max-width:240px;">
          <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#71717A;font-weight:600;">
            <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${dayColor};"></span>
            <span>Day ${item.dayIndex + 1} · 第 ${stopNumber} 站</span>
            ${item.startTime ? `<span>· ${escapeHtml(item.startTime)}</span>` : ''}
          </div>
          <div style="margin-top:4px;font-size:14px;font-weight:700;color:#111111;">${escapeHtml(item.title)}</div>
          ${item.locationName ? `<div style="margin-top:2px;font-size:11px;color:#71717A;">${escapeHtml(item.locationName)}</div>` : ''}
          ${transitHtml}
          <div style="margin-top:8px;">
            <a href="${navUrl}" target="_blank" rel="noreferrer" style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:#2563EB;text-decoration:none;">
              打开外部地图导航 ↗
            </a>
          </div>
        </div>
      `)

      marker.on('click', () => onSelectItem(item))
      markerMapRef.current.set(item.id, marker)
    }
  }, [plottedItems, routeLegs, routeSegments, focusedItemId, onSelectItem, trip.scope, toMapCoord])

  const plottedSignature = plottedItems.map(({ item }) => `${item.id}:${item.lat}:${item.lng}`).join('|')
  useEffect(() => {
    fitAllBounds()
  }, [activeDay, plottedSignature, tileStyle, fitAllBounds])

  useEffect(() => {
    if (!focusedItemId || !mapRef.current)
      return
    const target = trip.items.find(i => i.id === focusedItemId)
    if (!target || target.lat == null || target.lng == null)
      return
    mapRef.current.flyTo(toMapCoord(target.lat, target.lng), Math.max(mapRef.current.getZoom(), 14), {
      duration: 0.45,
    })
    const marker = markerMapRef.current.get(focusedItemId)
    if (marker)
      marker.openPopup()
  }, [focusedItemId, trip.items, toMapCoord])

  return (
    <div className="relative h-full min-h-420px w-full overflow-hidden rounded-[22px] bg-soft shadow-[0_2px_16px_rgba(17,17,17,0.06)]">
      {/* Leaflet Canvas */}
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* Minimal Top HUD: Left = Active Scope Pill, Right = Tile Switch + Recenter */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-[400] flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-surface/94 px-3 py-1.5 text-xs text-ink font-semibold shadow-[0_4px_16px_rgba(17,17,17,0.12)] backdrop-blur-md">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: activeDay === 'all' ? '#111111' : getDayColor(activeDay) }}
            />
            <span>{activeDay === 'all' ? '全部路线' : `Day ${activeDay + 1} 路线`}</span>
            <span className="text-[11px] text-muted font-medium tabular-nums">
              {plottedItems.length}
              站
            </span>
          </div>

          {activeDay !== 'all' && (
            <button
              type="button"
              onClick={() => onChangeActiveDay('all')}
              className="cursor-pointer border-0 rounded-full bg-obsidian/90 px-2.5 py-1.5 text-[11px] text-white font-semibold shadow-sm backdrop-blur-md transition hover:bg-obsidian"
            >
              看全部
            </button>
          )}

          {unlocatedCount > 0 && (
            <button
              type="button"
              disabled={geocoding}
              onClick={onBatchGeocode}
              className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-obsidian/90 px-3 py-1.5 text-[11px] text-white font-semibold shadow-sm backdrop-blur-md transition hover:bg-obsidian disabled:opacity-60"
            >
              {geocoding ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              <span>{geocoding ? '定位中...' : `自动标点 (${unlocatedCount})`}</span>
            </button>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {canSwitchToGoogle && (
            <button
              type="button"
              onClick={onSwitchToGoogle}
              title="切换回 Google 地图"
              className="h-8.5 inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-obsidian/90 px-2.5 text-[11px] text-white font-semibold shadow-[0_4px_16px_rgba(17,17,17,0.12)] backdrop-blur-md transition hover:bg-obsidian"
            >
              <span>Google</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTileStyle(prev => (prev === 'osm' ? 'amap' : 'osm'))}
            title="切换地图底图（OSM 全球标准 / 高德中文）"
            className="h-8.5 inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-surface/94 px-2.5 text-[11px] text-ink font-semibold shadow-[0_4px_16px_rgba(17,17,17,0.12)] backdrop-blur-md transition hover:bg-obsidian hover:text-white"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{tileStyle === 'amap' ? '高德' : 'OSM'}</span>
          </button>

          <button
            type="button"
            onClick={fitAllBounds}
            title="缩放至全部站点"
            className="h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-surface/94 text-ink shadow-[0_4px_16px_rgba(17,17,17,0.12)] backdrop-blur-md transition hover:bg-obsidian hover:text-white"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Subtle Bottom-Left Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-14 z-[400] flex items-center">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-full bg-surface/92 px-3 py-1.5 text-[11px] text-ink font-medium shadow-[0_4px_16px_rgba(17,17,17,0.1)] backdrop-blur-md">
          {(['subway', 'walk', 'bus', 'taxi', 'train'] as TransitMode[]).map((m) => {
            const meta = TRANSIT_META[m]
            return (
              <span key={m} className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-1.5 w-3.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span>{meta.shortLabel}</span>
              </span>
            )
          })}
          {loadingRoutes && (
            <span className="inline-flex items-center gap-1 text-muted">
              <Loader2 className="h-3 w-3 animate-spin" />
              算路中
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
