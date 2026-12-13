import type { ItineraryItemDTO, TransitMode, TripDetailDTO } from '@travelme/shared'
import type { GoogleRouteInfo } from '../../lib/googleMaps'
import { buildMapUrl } from '@travelme/shared'
import { Crosshair, Loader2, Sparkles, TramFront } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { openExternalUrl } from '../../lib/api'
import { formatDistance, getDayColor, TRANSIT_META } from '../../lib/constants'
import { getGoogleDirections, loadGoogleMaps, searchPlacesSmart } from '../../lib/googleMaps'

interface GoogleItineraryMapProps {
  trip: TripDetailDTO
  activeDay: number | 'all'
  onChangeActiveDay: (day: number | 'all') => void
  focusedItemId: string | null
  onSelectItem: (item: ItineraryItemDTO) => void
  onBatchGeocode: () => Promise<void>
  geocoding: boolean
}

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

function createPinSvgUrl(label: string, bgColor: string, active: boolean): string {
  const size = active ? 38 : 32
  const r = active ? 15 : 13
  const cx = size / 2
  const cy = size / 2
  const ring = active
    ? `<circle cx="${cx}" cy="${cy}" r="${r + 3.5}" fill="rgba(17,17,17,0.18)"/>`
    : ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    ${ring}
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${bgColor}" stroke="#FFFFFF" stroke-width="2.5"/>
    <text x="${cx}" y="${cy + 4.2}" text-anchor="middle" fill="#FFFFFF" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="${active ? 13 : 11.5}" font-weight="800">${escapeHtml(label)}</text>
  </svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

function buildGoogleBadgeLabel(toItem: ItineraryItemDTO, info?: GoogleRouteInfo): string {
  const manualMode = normalizeMode(toItem.transitMode)
  const effectiveMode = manualMode !== 'none' ? manualMode : (info?.resolvedMode || 'none')
  const meta = TRANSIT_META[effectiveMode] ?? TRANSIT_META.none
  const detail = (toItem.transitDetail || '').trim() || (info?.transitSummary || '').trim()
  const duration = (toItem.transitDuration || '').trim() || (info?.durationText || '').trim()
  const dist = info?.distanceText || (info ? formatDistance(info.distanceMeters) : '')

  if (detail) {
    const shortDetail = detail.length > 18 ? `${detail.slice(0, 18)}…` : detail
    return `${meta.emoji} ${shortDetail}${duration ? ` · ${duration}` : ''}`
  }

  const modeText = effectiveMode === 'none' ? '路线' : meta.shortLabel
  const suffix = [dist, duration].filter(Boolean).join(' · ')
  return `${meta.emoji} ${modeText}${suffix ? ` ${suffix}` : ''}`
}

export function GoogleItineraryMap({
  trip,
  activeDay,
  onChangeActiveDay,
  focusedItemId,
  onSelectItem,
  onBatchGeocode,
  geocoding,
}: GoogleItineraryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const gmapsRef = useRef<typeof google.maps | null>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const transitLayerRef = useRef<google.maps.TransitLayer | null>(null)
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null)
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map())
  const polylinesRef = useRef<google.maps.Polyline[]>([])
  const overlaysRef = useRef<google.maps.OverlayView[]>([])

  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showTransitLayer, setShowTransitLayer] = useState(false)
  const [routeInfos, setRouteInfos] = useState<Record<string, GoogleRouteInfo>>({})
  const [loadingRoutes, setLoadingRoutes] = useState(false)
  const [fallbackCenter, setFallbackCenter] = useState<{ lat: number, lng: number } | null>(null)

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

  // Load Google Maps SDK and initialize Map instance
  useEffect(() => {
    let cancelled = false
    const win = window as unknown as Record<string, unknown>
    const prevAuthFailure = win.gm_authFailure
    win.gm_authFailure = () => {
      if (!cancelled)
        setLoadError('Google 地图 API Key 鉴权失败，请检查 Key 或来源域名限制')
    }

    loadGoogleMaps().then((gmaps) => {
      if (cancelled)
        return
      if (!gmaps || !containerRef.current) {
        setLoadError('无法加载 Google 地图，请检查网络或 API Key 配置')
        return
      }
      gmapsRef.current = gmaps
      const map = new gmaps.Map(containerRef.current, {
        center: { lat: 35.6812, lng: 139.7671 },
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        zoomControl: true,
        gestureHandling: 'greedy',
        clickableIcons: true,
      })
      const transitLayer = new gmaps.TransitLayer()

      mapRef.current = map
      transitLayerRef.current = transitLayer
      infoWindowRef.current = new gmaps.InfoWindow()
      setReady(true)
    })

    return () => {
      cancelled = true
      if (prevAuthFailure === undefined)
        delete win.gm_authFailure
      else
        win.gm_authFailure = prevAuthFailure
    }
  }, [])

  // Toggle Google TransitLayer (subway & rail network)
  useEffect(() => {
    if (!transitLayerRef.current || !mapRef.current)
      return
    transitLayerRef.current.setMap(showTransitLayer ? mapRef.current : null)
  }, [showTransitLayer, ready])

  // Center on destination if no stops plotted yet
  const plottedCountRef = useRef(plottedItems.length)
  plottedCountRef.current = plottedItems.length
  useEffect(() => {
    if (!ready || plottedItems.length > 0 || fallbackCenter || !trip.destination)
      return
    let active = true
    searchPlacesSmart(trip.destination, { countryCode: trip.countryCode })
      .then((res) => {
        if (!active || !res?.length)
          return
        const pos = { lat: res[0].lat, lng: res[0].lng }
        setFallbackCenter(pos)
        if (plottedCountRef.current === 0) {
          mapRef.current?.setCenter(pos)
          mapRef.current?.setZoom(12)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [ready, plottedItems.length, fallbackCenter, trip.destination, trip.countryCode])

  // Fetch real Google Directions for visible route legs
  useEffect(() => {
    if (!ready || routeLegs.length === 0)
      return
    const missing = routeLegs.filter(leg => !routeInfos[leg.key])
    if (missing.length === 0)
      return

    let cancelled = false
    setLoadingRoutes(true)
    Promise.all(
      missing.map(async (leg) => {
        const info = await getGoogleDirections(
          { lat: leg.from.lat!, lng: leg.from.lng! },
          { lat: leg.to.lat!, lng: leg.to.lng! },
          leg.mode,
        )
        return info ? ([leg.key, info] as const) : null
      }),
    )
      .then((entries) => {
        if (cancelled)
          return
        const updates: Record<string, GoogleRouteInfo> = {}
        for (const entry of entries) {
          if (entry)
            updates[entry[0]] = entry[1]
        }
        if (Object.keys(updates).length > 0)
          setRouteInfos(prev => ({ ...prev, ...updates }))
      })
      .finally(() => {
        if (!cancelled)
          setLoadingRoutes(false)
      })

    return () => {
      cancelled = true
    }
  }, [ready, routeLegs, routeInfos])

  const fitAllBounds = useCallback(() => {
    const gmaps = gmapsRef.current
    const map = mapRef.current
    if (!gmaps || !map)
      return
    if (plottedItems.length === 1) {
      const { item } = plottedItems[0]
      map.panTo({ lat: item.lat!, lng: item.lng! })
      map.setZoom(14)
      return
    }
    if (plottedItems.length > 1) {
      const bounds = new gmaps.LatLngBounds()
      for (const { item } of plottedItems)
        bounds.extend({ lat: item.lat!, lng: item.lng! })
      map.fitBounds(bounds, 56)
    }
    else if (fallbackCenter) {
      map.panTo(fallbackCenter)
      map.setZoom(12)
    }
  }, [plottedItems, fallbackCenter])

  // Render markers, Google Directions polylines, and floating route badges
  useEffect(() => {
    const gmaps = gmapsRef.current
    const map = mapRef.current
    if (!ready || !gmaps || !map)
      return

    // Cleanup previous layers
    for (const m of markersRef.current.values())
      m.setMap(null)
    markersRef.current.clear()
    for (const p of polylinesRef.current)
      p.setMap(null)
    polylinesRef.current = []
    for (const ov of overlaysRef.current)
      ov.setMap(null)
    overlaysRef.current = []

    // Helper class for floating HTML midpoint badge
    const gm = gmaps
    class RouteBadgeOverlay extends gm.OverlayView {
      private div: HTMLDivElement | null = null
      constructor(
        private position: google.maps.LatLngLiteral,
        private html: string,
        private onClick: () => void,
      ) {
        super()
      }

      override onAdd() {
        const div = document.createElement('div')
        div.style.position = 'absolute'
        div.style.transform = 'translate(-50%, -50%)'
        div.style.cursor = 'pointer'
        div.innerHTML = this.html
        div.onclick = (e) => {
          e.stopPropagation()
          this.onClick()
        }
        this.div = div
        this.getPanes()?.overlayMouseTarget.appendChild(div)
      }

      override draw() {
        if (!this.div)
          return
        const projection = this.getProjection()
        if (!projection)
          return
        const pt = projection.fromLatLngToDivPixel(new gm.LatLng(this.position.lat, this.position.lng))
        if (pt) {
          this.div.style.left = `${pt.x}px`
          this.div.style.top = `${pt.y}px`
        }
      }

      override onRemove() {
        if (this.div) {
          this.div.onclick = null
          this.div.remove()
          this.div = null
        }
      }
    }

    // 1. Draw polylines & midpoint badges
    for (const leg of routeLegs) {
      const info = routeInfos[leg.key]
      const path = info?.path?.length
        ? info.path
        : [{ lat: leg.from.lat!, lng: leg.from.lng! }, { lat: leg.to.lat!, lng: leg.to.lng! }]

      const effectiveMode = leg.mode !== 'none' ? leg.mode : (info?.resolvedMode || 'none')
      const transitMeta = TRANSIT_META[effectiveMode] ?? TRANSIT_META.none
      const lineColor = info?.lineColor || (effectiveMode === 'none' ? getDayColor(leg.dayIndex) : transitMeta.color)
      const isWalk = effectiveMode === 'walk'

      // Outer white casing
      const halo = new gmaps.Polyline({
        path,
        strokeColor: '#FFFFFF',
        strokeOpacity: 0.92,
        strokeWeight: isWalk ? 6 : 8,
        zIndex: 10,
        map,
      })
      polylinesRef.current.push(halo)

      // Colored route polyline
      const line = new gmaps.Polyline({
        path,
        strokeColor: lineColor,
        strokeOpacity: isWalk ? 0 : 0.95,
        strokeWeight: 4.5,
        zIndex: 11,
        icons: isWalk
          ? [{
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 1,
                strokeWeight: 3.5,
                scale: 2.5,
              },
              offset: '0',
              repeat: '12px',
            }]
          : undefined,
        map,
      })
      polylinesRef.current.push(line)

      // Midpoint badge
      const midPoint = path[Math.floor(path.length / 2)] ?? path[0]
      const badgeText = buildGoogleBadgeLabel(leg.to, info)
      const badgeHtml = `<div class="tm-route-badge" style="color:${lineColor};"><span class="tm-route-badge-dot" style="background:${lineColor};"></span><span style="color:#111111;">${escapeHtml(badgeText)}</span></div>`
      const overlay = new RouteBadgeOverlay(midPoint, badgeHtml, () => onSelectItem(leg.to))
      overlay.setMap(map)
      overlaysRef.current.push(overlay)
    }

    // 2. Draw numbered stop pins
    for (const { item, stopNumber } of plottedItems) {
      const dayColor = getDayColor(item.dayIndex)
      const isFocused = item.id === focusedItemId
      const size = isFocused ? 38 : 32
      const marker = new gmaps.Marker({
        position: { lat: item.lat!, lng: item.lng! },
        map,
        zIndex: isFocused ? 900 : 500 + stopNumber,
        icon: {
          url: createPinSvgUrl(String(stopNumber), dayColor, isFocused),
          scaledSize: new gmaps.Size(size, size),
          anchor: new gmaps.Point(size / 2, size / 2),
        },
        title: item.title,
      })

      marker.addListener('click', () => {
        onSelectItem(item)
        const matchingLeg = routeLegs.find(l => l.to.id === item.id)
        const legInfo = matchingLeg ? routeInfos[matchingLeg.key] : undefined
        const mode = normalizeMode(item.transitMode)
        const meta = TRANSIT_META[mode !== 'none' ? mode : (legInfo?.resolvedMode || 'none')]
        const transitText = item.transitDetail.trim() || legInfo?.transitSummary || ''
        const durationText = item.transitDuration.trim() || legInfo?.durationText || ''
        const navUrl = buildMapUrl({
          scope: 'international',
          locationName: item.locationName || item.title,
          lat: item.lat,
          lng: item.lng,
        })

        const transitHtml = stopNumber > 1 && (transitText || durationText)
          ? `<div style="margin-top:6px;padding:6px 8px;border-radius:10px;background:#F4F5F7;font-size:11px;color:#27272A;">
              <strong>${meta.emoji} ${escapeHtml(meta.shortLabel)}</strong>${transitText ? `：${escapeHtml(transitText)}` : ''}${durationText ? ` · ${escapeHtml(durationText)}` : ''}
            </div>`
          : ''

        infoWindowRef.current?.setContent(`
          <div style="min-width:190px;max-width:250px;padding:2px 2px 4px;font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
            <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#71717A;font-weight:600;">
              <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${dayColor};"></span>
              <span>Day ${item.dayIndex + 1} · 第 ${stopNumber} 站</span>
              ${item.startTime ? `<span>· ${escapeHtml(item.startTime)}</span>` : ''}
            </div>
            <div style="margin-top:4px;font-size:14px;font-weight:700;color:#111111;">${escapeHtml(item.title)}</div>
            ${item.locationName ? `<div style="margin-top:2px;font-size:11px;color:#71717A;">${escapeHtml(item.locationName)}</div>` : ''}
            ${transitHtml}
            <div style="margin-top:8px;">
              <a href="${navUrl}" data-external-url="${navUrl}" target="_blank" rel="noreferrer" style="font-size:11px;font-weight:600;color:#2563EB;text-decoration:none;">
                在 Google 地图中打开 ↗
              </a>
            </div>
          </div>
        `)
        infoWindowRef.current?.open({ anchor: marker, map })
      })

      markersRef.current.set(item.id, marker)
    }
  }, [ready, plottedItems, routeLegs, routeInfos, focusedItemId, onSelectItem])

  // Auto-fit bounds when active day or coordinates change
  const plottedSignature = plottedItems.map(({ item }) => `${item.id}:${item.lat}:${item.lng}`).join('|')
  useEffect(() => {
    if (ready)
      fitAllBounds()
  }, [ready, activeDay, plottedSignature, fitAllBounds])

  // Re-sync Google Maps when container transitions from hidden (0x0) to visible on mobile
  useEffect(() => {
    if (!ready || !containerRef.current || !mapRef.current || !gmapsRef.current)
      return
    const el = containerRef.current
    let wasZero = el.clientWidth === 0 || el.clientHeight === 0
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect)
        return
      if (rect.width === 0 || rect.height === 0) {
        wasZero = true
        return
      }
      if (wasZero) {
        wasZero = false
        if (mapRef.current)
          gmapsRef.current?.event.trigger(mapRef.current, 'resize')
        fitAllBounds()
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ready, fitAllBounds])

  // Intercept InfoWindow external links so iOS WKWebView opens native Maps / Safari
  useEffect(() => {
    const el = containerRef.current
    if (!el)
      return
    const handleClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest('a[data-external-url]') as HTMLAnchorElement | null
      const url = anchor?.getAttribute('data-external-url')
      if (!url)
        return
      e.preventDefault()
      e.stopPropagation()
      void openExternalUrl(url)
    }
    el.addEventListener('click', handleClick)
    return () => el.removeEventListener('click', handleClick)
  }, [])

  // Pan to focused stop
  useEffect(() => {
    if (!ready || !focusedItemId || !mapRef.current)
      return
    const target = trip.items.find(i => i.id === focusedItemId)
    if (!target || target.lat == null || target.lng == null)
      return
    mapRef.current.panTo({ lat: target.lat, lng: target.lng })
    if ((mapRef.current.getZoom() ?? 12) < 14)
      mapRef.current.setZoom(14)
  }, [ready, focusedItemId, trip.items])

  return (
    <div className="relative h-full min-h-420px w-full overflow-hidden rounded-[22px] bg-soft shadow-[0_2px_16px_rgba(17,17,17,0.06)]">
      <div ref={containerRef} className="h-full w-full" />

      {!ready && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-soft px-4 text-center text-xs text-muted">
          {loadError
            ? (
                <span>{loadError}</span>
              )
            : (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  <span>正在加载 Google 地图...</span>
                </>
              )}
        </div>
      )}

      {/* Minimal Top HUD */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex items-center justify-between gap-2">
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
          <button
            type="button"
            onClick={() => setShowTransitLayer(prev => !prev)}
            title="显示/隐藏 Google 地铁与轨道交通线网"
            className={`h-8.5 inline-flex cursor-pointer items-center gap-1 border-0 rounded-full px-2.5 text-[11px] font-semibold shadow-[0_4px_16px_rgba(17,17,17,0.12)] backdrop-blur-md transition ${
              showTransitLayer
                ? 'bg-obsidian text-white'
                : 'bg-surface/94 text-ink hover:bg-soft'
            }`}
          >
            <TramFront className="h-3.5 w-3.5" />
            <span>地铁网</span>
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
      <div className="pointer-events-none absolute bottom-3 left-3 right-14 z-20 flex items-center">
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
              Google 算路中
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
