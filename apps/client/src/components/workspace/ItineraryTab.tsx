import type { ActivityStatus, ItineraryItemDTO, PlaceSearchResultDTO, TransitMode, TripDetailDTO } from '@travelme/shared'
import type { DropdownMenuItem } from '../ui/Popover'
import { getDateForDayIndex, getTripDayCount } from '@travelme/shared'
import dayjs from 'dayjs'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Map as MapIcon,
  MapPin,
  Plus,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ACTIVITY_META,
  ACTIVITY_STATUS_META,
  formatMoney,
  getDayColor,
  TRANSIT_META,
} from '../../lib/constants'
import { searchPlacesSmart } from '../../lib/googleMaps'
import { AppDropdown } from '../ui/Popover'
import { ItineraryMap } from './ItineraryMap'
import { StopDetailDrawer } from './StopDetailDrawer'
import { TripNotesModal } from './TripNotesModal'

export type ItineraryViewMode = 'overview' | number

interface ItineraryTabProps {
  trip: TripDetailDTO
  canEdit: boolean
  viewMode: ItineraryViewMode
  onChangeView: (next: ItineraryViewMode) => void
  onAdd: (dayIndex: number) => void
  onQuickAdd: (dayIndex: number, title: string, sortOrder: number, place?: PlaceSearchResultDTO) => Promise<void>
  onPatchItem: (itemId: string, patch: Record<string, unknown>) => Promise<void>
  onUpdateTripNotes: (notes: string) => Promise<void>
  onBatchGeocode: (dayFilter: number | 'all') => Promise<void>
  geocoding: boolean
  onEdit: (item: ItineraryItemDTO) => void
  onDelete: (itemId: string) => void
  onMove: (dayIndex: number, index: number, delta: -1 | 1, dayItems: ItineraryItemDTO[]) => void
  onMoveToDay: (itemId: string, targetDayIndex: number) => Promise<void>
  onCopy: (text: string, label: string) => void
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function normalizeMode(mode?: TransitMode | string): TransitMode {
  if (mode && mode in TRANSIT_META)
    return mode as TransitMode
  return 'none'
}

interface QuickPlaceAddBarProps {
  dayIndex: number
  nextStopNumber: number
  destination: string
  countryCode: string
  onAddStop: (title: string, place?: PlaceSearchResultDTO) => Promise<void>
}

function QuickPlaceAddBar({
  dayIndex,
  nextStopNumber,
  destination,
  countryCode,
  onAddStop,
}: QuickPlaceAddBarProps) {
  const [text, setText] = useState('')
  const [suggestions, setSuggestions] = useState<PlaceSearchResultDTO[]>([])
  const [searching, setSearching] = useState(false)
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node))
        setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function handleChange(next: string) {
    setText(next)
    if (timerRef.current)
      window.clearTimeout(timerRef.current)
    const trimmed = next.trim()
    if (trimmed.length >= 2) {
      setSearching(true)
      setOpen(true)
      timerRef.current = window.setTimeout(async () => {
        try {
          const results = await searchPlacesSmart(trimmed, { near: destination, countryCode })
          setSuggestions(results)
        }
        catch {
          setSuggestions([])
        }
        finally {
          setSearching(false)
        }
      }, 340)
    }
    else {
      setSuggestions([])
      setSearching(false)
      setOpen(false)
    }
  }

  async function submitText(place?: PlaceSearchResultDTO) {
    const title = place ? place.name : text.trim()
    if (!title || adding)
      return
    setAdding(true)
    setOpen(false)
    try {
      await onAddStop(title, place)
      setText('')
      setSuggestions([])
    }
    finally {
      setAdding(false)
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submitText()
        }}
        className="flex items-center gap-2.5 rounded-2xl bg-surface px-3.5 py-2.5 shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-border/70 transition focus-within:ring-obsidian/30"
      >
        <span className="h-7 w-7 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
          {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
        </span>
        <input
          type="text"
          value={text}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0)
              setOpen(true)
          }}
          placeholder={
            nextStopNumber === 1
              ? `快速添加 Day ${dayIndex + 1} 第一站（输入景点/餐厅名回车）`
              : '快速添加下一站（输入景点名自动联想，回车加入）'
          }
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink font-medium outline-none placeholder:text-subtle"
        />
        {text.trim() && (
          <button
            type="submit"
            disabled={adding}
            className="shrink-0 cursor-pointer border-0 rounded-full bg-obsidian px-3.5 py-1.5 text-xs text-white font-semibold disabled:opacity-50"
          >
            {adding ? '添加中' : '加入'}
          </button>
        )}
      </form>

      {open && (searching || suggestions.length > 0 || text.trim().length >= 2) && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-60 overflow-y-auto border border-border rounded-2xl bg-surface p-1.5 shadow-[0_18px_40px_rgba(17,17,17,0.18)] ring-1 ring-ink/5">
          {searching && suggestions.length === 0
            ? (
                <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>正在查找地图地点...</span>
                </div>
              )
            : suggestions.length === 0
              ? (
                  <button
                    type="button"
                    onClick={() => submitText()}
                    className="w-full flex cursor-pointer items-center justify-between gap-2 border-0 rounded-xl bg-transparent px-3 py-2.5 text-left text-xs text-muted transition hover:bg-canvas hover:text-ink"
                  >
                    <span className="truncate">
                      直接添加「
                      <strong className="text-ink">{text.trim()}</strong>
                      」
                    </span>
                    <span className="shrink-0 rounded-full bg-obsidian px-2.5 py-0.5 text-[10px] text-white font-semibold">
                      加入
                    </span>
                  </button>
                )
              : (
                  <>
                    {suggestions.map(place => (
                      <button
                        key={`${place.lat}-${place.lng}-${place.displayName}`}
                        type="button"
                        onClick={() => submitText(place)}
                        className="w-full flex cursor-pointer items-start gap-2.5 border-0 rounded-xl bg-transparent px-2.5 py-2 text-left transition hover:bg-canvas"
                      >
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs text-ink font-semibold">{place.name}</div>
                          <div className="truncate text-[11px] text-muted">{place.address}</div>
                        </div>
                        <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[10px] text-muted font-medium">
                          选此地点
                        </span>
                      </button>
                    ))}
                  </>
                )}
        </div>
      )}
    </div>
  )
}

interface CompactStopRowProps {
  item: ItineraryItemDTO
  stopNumber: number
  dayColor: string
  active: boolean
  isLast: boolean
  onOpenDetail: () => void
}

function CompactStopRow({
  item,
  stopNumber,
  dayColor,
  active,
  isLast,
  onOpenDetail,
}: CompactStopRowProps) {
  const meta = ACTIVITY_META[item.category] ?? ACTIVITY_META.other
  const status: ActivityStatus = item.status && item.status in ACTIVITY_STATUS_META ? item.status : 'none'
  const statusMeta = ACTIVITY_STATUS_META[status]
  const hasCoords = item.lat != null && item.lng != null
  const firstNoteLine = (item.notes || '').split('\n').map(l => l.trim()).find(Boolean) || ''

  return (
    <button
      id={`stop-${item.id}`}
      type="button"
      onClick={onOpenDetail}
      className={`group w-full flex cursor-pointer items-stretch gap-3 border-0 rounded-2xl px-3 py-3 text-left transition ${
        active
          ? 'bg-canvas ring-1 ring-obsidian/15'
          : 'bg-transparent hover:bg-canvas/70 active:bg-canvas'
      }`}
    >
      {/* Left: Time + Vertical Axis Pin */}
      <div className="w-12 flex shrink-0 flex-col items-center">
        <span className="text-xs text-ink font-bold leading-5 tabular-nums">
          {item.startTime || '--:--'}
        </span>
        <span
          style={{ backgroundColor: dayColor }}
          className="shadow-xs mt-1.5 h-6 w-6 flex shrink-0 items-center justify-center rounded-full text-[11px] text-white font-extrabold tabular-nums"
        >
          {stopNumber}
        </span>
        {!isLast && (
          <span className="mt-1.5 min-h-3 w-0.5 flex-1 rounded-full bg-border/80" />
        )}
      </div>

      {/* Middle: Scannable 2-line core summary */}
      <div className="min-w-0 flex-1 pb-0.5">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`m-0 min-w-0 flex-1 text-[15px] font-bold leading-snug ${
              status === 'done' ? 'text-muted line-through' : 'text-ink'
            }`}
          >
            {item.title}
          </h3>

          <div className="mt-0.5 flex shrink-0 items-center gap-1.5">
            {status !== 'none' && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}>
                {status === 'done'
                  ? <Check className="h-2.5 w-2.5" />
                  : (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: statusMeta.dotColor }}
                      />
                    )}
                <span>{statusMeta.label}</span>
              </span>
            )}
            <ChevronRight className="h-4 w-4 text-subtle/70 transition group-hover:translate-x-0.5 group-hover:text-ink" />
          </div>
        </div>

        {/* Location + Booking Ref + Cost */}
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
          {item.locationName && (
            <span className="min-w-0 inline-flex items-center gap-1">
              <MapPin className={`h-3 w-3 shrink-0 ${hasCoords ? 'text-[#059669]' : 'text-[#EA580C]'}`} />
              <span className="max-w-190px truncate sm:max-w-260px">{item.locationName}</span>
            </span>
          )}
          <span className="text-[11px] text-subtle">{meta.label}</span>
          {item.bookingRef && (
            <span className="rounded bg-canvas px-1.5 py-0.2 text-[11px] text-ink font-semibold font-mono">
              {item.bookingRef}
            </span>
          )}
          {item.costEstimate > 0 && (
            <span className="text-[11px] text-ink font-semibold tabular-nums">
              {formatMoney(item.costEstimate, item.currency)}
            </span>
          )}
        </div>

        {/* Single-line subtle note preview (no nested gray box, no wall of text) */}
        {firstNoteLine && (
          <p className="line-clamp-1 mb-0 mt-1 text-xs text-subtle leading-relaxed">
            {firstNoteLine}
          </p>
        )}
      </div>
    </button>
  )
}

export function ItineraryTab({
  trip,
  canEdit,
  viewMode,
  onChangeView,
  onAdd,
  onQuickAdd,
  onPatchItem,
  onUpdateTripNotes,
  onBatchGeocode,
  geocoding,
  onEdit,
  onDelete,
  onMove,
  onMoveToDay,
  onCopy,
}: ItineraryTabProps) {
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null)
  const [detailItemId, setDetailItemId] = useState<string | null>(null)
  const [showNotesModal, setShowNotesModal] = useState(false)
  const [showMobileMap, setShowMobileMap] = useState(false)
  const [closingMobileMap, setClosingMobileMap] = useState(false)
  const prevViewModeRef = useRef<ItineraryViewMode>(viewMode)
  const [slideDir, setSlideDir] = useState<'forward' | 'back'>('forward')

  useEffect(() => {
    const prev = prevViewModeRef.current
    if (prev !== viewMode) {
      if (viewMode === 'overview')
        setSlideDir('back')
      else if (prev === 'overview')
        setSlideDir('forward')
      else
        setSlideDir(viewMode >= prev ? 'forward' : 'back')
      prevViewModeRef.current = viewMode
    }
  }, [viewMode])

  const closeMobileMap = useCallback(() => {
    if (closingMobileMap)
      return
    setClosingMobileMap(true)
    window.setTimeout(() => {
      setShowMobileMap(false)
      setClosingMobileMap(false)
    }, 180)
  }, [closingMobileMap])

  const dayCount = useMemo(
    () => getTripDayCount(trip.startDate, trip.endDate),
    [trip.startDate, trip.endDate],
  )

  const itemsByDay = useMemo(() => {
    const map = new Map<number, ItineraryItemDTO[]>()
    for (let i = 0; i < dayCount; i++)
      map.set(i, [])
    for (const item of trip.items) {
      const idx = Math.min(Math.max(0, item.dayIndex), dayCount - 1)
      const list = map.get(idx) ?? []
      list.push(item)
      map.set(idx, list)
    }
    for (const list of map.values())
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime))
    return map
  }, [trip.items, dayCount])

  const mapDayFilter: number | 'all' = viewMode === 'overview' ? 'all' : viewMode

  const detailContext = useMemo(() => {
    if (!detailItemId)
      return null
    for (const [dayIdx, list] of itemsByDay.entries()) {
      const idx = list.findIndex(i => i.id === detailItemId)
      if (idx !== -1) {
        return {
          item: list[idx],
          dayIndex: dayIdx,
          index: idx,
          stopNumber: idx + 1,
          dayItems: list,
        }
      }
    }
    return null
  }, [detailItemId, itemsByDay])

  const handleSelectFromMap = useCallback((item: ItineraryItemDTO) => {
    setFocusedItemId(item.id)
    if (viewMode === 'overview')
      onChangeView(item.dayIndex)
    setDetailItemId(item.id)
  }, [viewMode, onChangeView])

  const notesFirstLine = useMemo(() => {
    return (trip.notes || '')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .slice(0, 2)
      .join(' ')
  }, [trip.notes])

  const activeDayIdx = typeof viewMode === 'number' ? Math.min(Math.max(0, viewMode), dayCount - 1) : 0
  const activeDateStr = getDateForDayIndex(trip.startDate, activeDayIdx)
  const activeWeekday = WEEKDAYS[dayjs(activeDateStr).day()]
  const activeDayItems = itemsByDay.get(activeDayIdx) ?? []
  const activeDayColor = getDayColor(activeDayIdx)
  const activeDayCost = activeDayItems.reduce((sum, it) => sum + (it.costEstimate || 0), 0)

  const dayPickerMenu: DropdownMenuItem[] = useMemo(() => {
    return Array.from({ length: dayCount }, (_, idx) => {
      const d = getDateForDayIndex(trip.startDate, idx)
      const w = WEEKDAYS[dayjs(d).day()]
      const cnt = itemsByDay.get(idx)?.length ?? 0
      return {
        key: `day-${idx}`,
        label: (
          <div className="min-w-160px flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-semibold">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: getDayColor(idx) }}
              />
              <span>
                Day
                {' '}
                {idx + 1}
              </span>
              <span className="text-xs text-muted font-normal tabular-nums">
                {d.slice(5)}
                {' '}
                {w}
              </span>
            </span>
            <span className="text-[11px] text-subtle tabular-nums">
              {cnt}
              {' 站'}
            </span>
          </div>
        ),
        onClick: () => {
          onChangeView(idx)
          setFocusedItemId(null)
        },
      }
    })
  }, [dayCount, trip.startDate, itemsByDay, onChangeView])

  // Render Overview Mode (Level 1: Book Table of Contents)
  const renderOverviewList = () => (
    <div className="flex flex-col gap-3">
      {/* Compact Trip Notes / Hotel Entry Row */}
      <button
        type="button"
        onClick={() => setShowNotesModal(true)}
        className="w-full flex cursor-pointer items-center gap-3 border-0 d-row text-left transition active:scale-99 hover:bg-surface/90"
      >
        <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
          <FileText className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink font-bold">行前备忘与住宿</span>
            {!notesFirstLine && (
              <span className="text-[11px] text-subtle">选填</span>
            )}
          </div>
          <p className="mb-0 mt-0.5 truncate text-xs text-muted">
            {notesFirstLine || '收纳酒店地址、入住信息、交通卡等跨天信息'}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
      </button>

      {/* Mobile Quick Map Overview Button */}
      <div className="flex items-center justify-between px-1 pt-1">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-subtle" />
          <h2 className="m-0 text-sm text-ink font-bold">
            每日日程目录
            <span className="ml-1.5 text-xs text-muted font-medium tabular-nums">
              {dayCount}
              {' 天 · '}
              {trip.items.length}
              {' 站'}
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowMobileMap(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full bg-surface px-3 py-1.5 text-xs text-ink font-semibold shadow-[0_2px_8px_rgba(17,17,17,0.05)] transition lg:hidden hover:bg-soft"
        >
          <MapIcon className="h-3.5 w-3.5" />
          <span>总览地图</span>
        </button>
      </div>

      {/* Day Directory List (elevated editorial cards, Planner. inspired) */}
      <div className="tm-stagger flex flex-col gap-2.5">
        {Array.from({ length: dayCount }, (_, dayIdx) => {
          const dateStr = getDateForDayIndex(trip.startDate, dayIdx)
          const weekday = WEEKDAYS[dayjs(dateStr).day()]
          const dayItems = itemsByDay.get(dayIdx) ?? []
          const dayColor = getDayColor(dayIdx)
          const dayCost = dayItems.reduce((sum, it) => sum + (it.costEstimate || 0), 0)
          const routeSummary = dayItems.map(i => i.locationName || i.title).filter(Boolean)

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => {
                onChangeView(dayIdx)
                setFocusedItemId(null)
              }}
              className="group w-full flex cursor-pointer items-center gap-3.5 border border-black/[0.04] rounded-[22px] bg-surface px-4 py-3.5 text-left shadow-[0_6px_22px_-12px_rgba(20,21,24,0.08)] transition-all duration-200 hover:shadow-[0_12px_28px_-12px_rgba(20,21,24,0.13)] hover:-translate-y-0.5"
            >
              {/* Soft Rounded Day Number Badge */}
              <div className="h-12 w-12 flex shrink-0 flex-col items-center justify-center rounded-2xl bg-soft/85">
                <div className="flex items-center gap-1">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: dayColor }}
                  />
                  <span className="text-[9px] text-subtle font-semibold leading-none tracking-wider">DAY</span>
                </div>
                <span className="mt-0.5 text-lg text-ink font-bold leading-none tabular-nums">
                  {String(dayIdx + 1).padStart(2, '0')}
                </span>
              </div>

              {/* Day Summary */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm text-ink font-semibold tabular-nums">
                      {dateStr.slice(5).replace('-', '月')}
                      日
                    </span>
                    <span className="text-xs text-muted">{weekday}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs text-muted tabular-nums">
                    {dayCost > 0 && (
                      <span className="hidden text-subtle sm:inline">
                        约
                        {' '}
                        {formatMoney(dayCost, trip.baseCurrency)}
                      </span>
                    )}
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      dayItems.length > 0 ? 'bg-soft text-ink' : 'bg-canvas text-subtle'
                    }`}
                    >
                      {dayItems.length > 0 ? `${dayItems.length} 站` : '未安排'}
                    </span>
                  </div>
                </div>

                {routeSummary.length > 0
                  ? (
                      <p className="line-clamp-2 mb-0 mt-1 text-xs text-muted leading-relaxed">
                        {routeSummary.join(' → ')}
                      </p>
                    )
                  : (
                      <p className="mb-0 mt-1 text-xs text-subtle">
                        点击进入规划这一天的路线与时间轴
                      </p>
                    )}
              </div>

              <span className="h-7 w-7 flex shrink-0 items-center justify-center rounded-full bg-canvas text-subtle transition group-hover:bg-obsidian group-hover:text-white">
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )

  // Render Single-Day Focus Mode (Level 2: Focused Day Workspace)
  const renderSingleDayWorkspace = () => (
    <div className="flex flex-col gap-3">
      {/* Mobile Sticky Sub-Page Navigation Bar */}
      <div className="safe-top-bar sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border/60 bg-canvas/95 px-3 pb-2.5 backdrop-blur-md -mx-4 lg:hidden">
        <button
          type="button"
          onClick={() => onChangeView('overview')}
          className="shadow-xs inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 rounded-full bg-surface px-3 py-1.5 text-xs text-ink font-semibold transition active:scale-95"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>总览</span>
        </button>

        <div className="min-w-0 flex items-center gap-0.5">
          <button
            type="button"
            disabled={activeDayIdx <= 0}
            onClick={() => {
              onChangeView(activeDayIdx - 1)
              setFocusedItemId(null)
            }}
            aria-label="上一天"
            className="h-8 w-8 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-ink transition hover:bg-surface disabled:opacity-25"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <AppDropdown items={dayPickerMenu}>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-transparent px-2 py-1 text-sm text-ink font-bold tabular-nums transition hover:bg-surface"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: activeDayColor }}
              />
              <span>
                Day
                {' '}
                {activeDayIdx + 1}
              </span>
              <span className="text-xs text-muted font-medium">
                {activeDateStr.slice(5)}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-subtle" />
            </button>
          </AppDropdown>

          <button
            type="button"
            disabled={activeDayIdx >= dayCount - 1}
            onClick={() => {
              onChangeView(activeDayIdx + 1)
              setFocusedItemId(null)
            }}
            aria-label="下一天"
            className="h-8 w-8 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-ink transition hover:bg-surface disabled:opacity-25"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowMobileMap(true)}
            aria-label="查看当天地图"
            className="shadow-xs h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-surface text-ink transition active:scale-95"
          >
            <MapIcon className="h-4 w-4" />
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => onAdd(activeDayIdx)}
              aria-label="添加站点"
              className="shadow-xs h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-obsidian text-white transition active:scale-95"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Desktop Compact Day Switcher Header */}
      <div className="hidden items-center justify-between gap-2 lg:flex">
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onChangeView('overview')}
            className="h-8 d-btn-white shrink-0 px-2.5 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>总览</span>
          </button>

          {Array.from({ length: dayCount }, (_, idx) => {
            const count = itemsByDay.get(idx)?.length ?? 0
            const active = activeDayIdx === idx
            const color = getDayColor(idx)
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onChangeView(idx)
                  setFocusedItemId(null)
                }}
                className={`h-8.5 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition ${
                  active
                    ? 'border border-obsidian bg-obsidian text-white font-semibold shadow-sm'
                    : 'border border-black/[0.06] bg-surface text-ink hover:bg-soft/70'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: active ? '#FFFFFF' : color }}
                />
                <span>
                  Day
                  {' '}
                  {idx + 1}
                </span>
                {count > 0 && (
                  <span className={`text-[10px] tabular-nums ${active ? 'text-white/75' : 'text-subtle'}`}>
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => onAdd(activeDayIdx)}
            className="h-8 d-btn-black shrink-0 px-3 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>添加站点</span>
          </button>
        )}
      </div>

      {/* Day Header Summary */}
      <div className="flex items-center justify-between px-1 pt-0.5">
        <div className="flex items-center gap-2">
          <span className="h-6 inline-flex items-center gap-1.5 border border-border rounded-md bg-surface px-2 text-xs text-ink font-semibold tabular-nums">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: activeDayColor }}
            />
            Day
            {' '}
            {activeDayIdx + 1}
          </span>
          <h2 className="m-0 text-base text-ink font-semibold tabular-nums">
            {activeDateStr.slice(5).replace('-', '月')}
            日
            <span className="ml-1.5 text-xs text-muted font-normal">{activeWeekday}</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted tabular-nums">
          <span>
            共
            {' '}
            {activeDayItems.length}
            {' 站'}
          </span>
          {activeDayCost > 0 && (
            <span>
              · 约
              {' '}
              {formatMoney(activeDayCost, trip.baseCurrency)}
            </span>
          )}
        </div>
      </div>

      {/* Clean Single-Container Timeline Card */}
      <div className="d-card p-2.5 sm:p-3.5">
        {activeDayItems.length === 0
          ? (
              <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                <div className="h-11 w-11 flex items-center justify-center rounded-full bg-canvas text-subtle">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <p className="mb-0 mt-3 text-sm text-ink font-bold">
                  Day
                  {' '}
                  {activeDayIdx + 1}
                  {' 还没有安排'}
                </p>
                <p className="mb-0 mt-1 text-xs text-muted">
                  在下方输入景点名回车即可快速加入，或点右上角添加详细日程
                </p>
              </div>
            )
          : (
              <div className="flex flex-col">
                {activeDayItems.map((item, idx) => {
                  const safeMode = normalizeMode(item.transitMode)
                  const transitMeta = TRANSIT_META[safeMode]
                  const hasTransit = idx > 0 && (
                    safeMode !== 'none'
                    || Boolean(item.transitDetail?.trim())
                    || Boolean(item.transitDuration?.trim())
                  )

                  return (
                    <div key={item.id}>
                      {/* Unified Lucide inline transit connector (no native Emoji clash) */}
                      {hasTransit && (() => {
                        const TransitIcon = transitMeta.icon
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedItemId(item.id)
                              setDetailItemId(item.id)
                            }}
                            className="my-0.5 ml-6 max-w-[calc(100%-24px)] flex cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2 py-1 text-left text-[11px] text-muted transition hover:text-ink"
                          >
                            <span className="h-3.5 w-0.5 shrink-0 rounded-full bg-border" />
                            <TransitIcon className="h-3 w-3 shrink-0 text-muted" />
                            <span className="shrink-0 text-ink font-medium">
                              {transitMeta.shortLabel}
                            </span>
                            {item.transitDuration && (
                              <span className="shrink-0 text-ink font-semibold tabular-nums">
                                {item.transitDuration}
                              </span>
                            )}
                            {item.transitDetail && (
                              <span className="truncate text-subtle">
                                ·
                                {' '}
                                {item.transitDetail}
                              </span>
                            )}
                          </button>
                        )
                      })()}

                      <CompactStopRow
                        item={item}
                        stopNumber={idx + 1}
                        dayColor={activeDayColor}
                        active={focusedItemId === item.id || detailItemId === item.id}
                        isLast={idx === activeDayItems.length - 1}
                        onOpenDetail={() => {
                          setFocusedItemId(item.id)
                          setDetailItemId(item.id)
                        }}
                      />
                    </div>
                  )
                })}
              </div>
            )}
      </div>

      {/* Fast Autocomplete Quick Add */}
      {canEdit && (
        <QuickPlaceAddBar
          dayIndex={activeDayIdx}
          nextStopNumber={activeDayItems.length + 1}
          destination={trip.destination}
          countryCode={trip.countryCode}
          onAddStop={(title, place) => onQuickAdd(activeDayIdx, title, activeDayItems.length, place)}
        />
      )}
    </div>
  )

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left / Main Column */}
        <div
          key={`itinerary-view-${String(viewMode)}`}
          className={`min-w-0 lg:col-span-6 xl:col-span-6 ${
            slideDir === 'back' ? 'tm-slide-back' : 'tm-slide-forward'
          }`}
        >
          {viewMode === 'overview' ? renderOverviewList() : renderSingleDayWorkspace()}
        </div>

        {/* Desktop Right Column: Always-Synced Clean Map */}
        <div className="hidden lg:sticky lg:top-4 lg:col-span-6 xl:col-span-6 lg:block lg:h-[calc(100dvh-2rem)]">
          <ItineraryMap
            trip={trip}
            activeDay={mapDayFilter}
            onChangeActiveDay={next => onChangeView(next === 'all' ? 'overview' : next)}
            focusedItemId={focusedItemId}
            onSelectItem={handleSelectFromMap}
            onBatchGeocode={() => onBatchGeocode(mapDayFilter)}
            geocoding={geocoding}
          />
        </div>
      </div>

      {/* Mobile Full-Screen Map Sub-Page Overlay */}
      {showMobileMap && (
        <div
          className={`fixed inset-0 z-50 flex flex-col bg-canvas lg:hidden ${
            closingMobileMap ? 'tm-sheet-exit' : 'tm-sheet-enter'
          }`}
        >
          <div className="safe-top-bar flex items-center justify-between gap-2 border-b border-border/70 bg-surface px-4 pb-3">
            <button
              type="button"
              onClick={closeMobileMap}
              className="inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full bg-canvas px-3 py-1.5 text-xs text-ink font-semibold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{viewMode === 'overview' ? '返回总览' : `返回 Day ${activeDayIdx + 1}`}</span>
            </button>
            <span className="text-sm text-ink font-bold tabular-nums">
              {viewMode === 'overview'
                ? '全行程路线总览'
                : `Day ${activeDayIdx + 1} · ${activeDateStr.slice(5)} 路线`}
            </span>
            <span className="w-16" />
          </div>

          <div className="min-h-0 flex-1 p-3">
            <ItineraryMap
              trip={trip}
              activeDay={mapDayFilter}
              onChangeActiveDay={next => onChangeView(next === 'all' ? 'overview' : next)}
              focusedItemId={focusedItemId}
              onSelectItem={(item) => {
                setFocusedItemId(item.id)
                setDetailItemId(item.id)
              }}
              onBatchGeocode={() => onBatchGeocode(mapDayFilter)}
              geocoding={geocoding}
            />
          </div>
        </div>
      )}

      {/* Level 3: Stop Detail Drawer */}
      <StopDetailDrawer
        item={detailContext?.item ?? null}
        stopNumber={detailContext?.stopNumber ?? 1}
        trip={trip}
        canEdit={canEdit}
        isFirst={(detailContext?.index ?? 0) === 0}
        isLast={!detailContext || detailContext.index >= detailContext.dayItems.length - 1}
        onClose={() => setDetailItemId(null)}
        onPatch={onPatchItem}
        onEditFull={onEdit}
        onDelete={onDelete}
        onMoveUp={() => {
          if (detailContext)
            onMove(detailContext.dayIndex, detailContext.index, -1, detailContext.dayItems)
        }}
        onMoveDown={() => {
          if (detailContext)
            onMove(detailContext.dayIndex, detailContext.index, 1, detailContext.dayItems)
        }}
        onMoveToDay={onMoveToDay}
        onCopy={onCopy}
      />

      {/* Trip Notes / Hotel Info Modal */}
      {showNotesModal && (
        <TripNotesModal
          notes={trip.notes || ''}
          canEdit={canEdit}
          onClose={() => setShowNotesModal(false)}
          onSave={onUpdateTripNotes}
          onCopy={onCopy}
        />
      )}
    </>
  )
}
