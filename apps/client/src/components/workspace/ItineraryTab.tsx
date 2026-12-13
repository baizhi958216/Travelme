import type { ActivityStatus, ItineraryItemDTO, PlaceSearchResultDTO, TransitMode, TripDetailDTO } from '@travelme/shared'
import type { MenuProps } from 'antd'
import { buildMapUrl, getDateForDayIndex, getTripDayCount } from '@travelme/shared'
import { Dropdown } from 'antd'
import dayjs from 'dayjs'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  CircleCheck,
  Clock,
  Loader2,
  Map as MapIcon,
  MapPin,
  MoreHorizontal,
  Navigation,
  Pencil,
  Plus,
  Route,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { openExternalUrl } from '../../lib/api'
import { ACTIVITY_META, ACTIVITY_STATUS_META, ACTIVITY_STATUS_OPTIONS, formatMoney, getDayColor, TRANSIT_META } from '../../lib/constants'
import { searchPlacesSmart } from '../../lib/googleMaps'
import { ItineraryMap } from './ItineraryMap'
import { PlaceSearchInput } from './PlaceSearchInput'

interface ItineraryTabProps {
  trip: TripDetailDTO
  selectedDay: number
  onSelectDay: (day: number) => void
  onAdd: (dayIndex: number) => void
  onQuickAdd: (dayIndex: number, title: string, sortOrder: number, place?: PlaceSearchResultDTO) => Promise<void>
  onPatchItem: (itemId: string, patch: Record<string, unknown>) => Promise<void>
  onUpdateTripNotes: (notes: string) => Promise<void>
  onBatchGeocode: (dayFilter: number | 'all') => Promise<void>
  geocoding: boolean
  onEdit: (item: ItineraryItemDTO) => void
  onDelete: (itemId: string) => void
  onMove: (dayIndex: number, index: number, delta: -1 | 1, dayItems: ItineraryItemDTO[]) => void
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const TRANSIT_MODES: TransitMode[] = ['subway', 'walk', 'bus', 'taxi', 'train', 'drive', 'ferry']

function normalizeMode(mode?: TransitMode | string): TransitMode {
  if (mode && mode in TRANSIT_META)
    return mode as TransitMode
  return 'none'
}

interface TransitEditorProps {
  item: ItineraryItemDTO
  onSave: (patch: { transitMode: TransitMode, transitDetail: string, transitDuration: string }) => Promise<void>
}

function TransitConnector({ item, onSave }: TransitEditorProps) {
  const safeMode = normalizeMode(item.transitMode)
  const [editing, setEditing] = useState(false)
  const [mode, setMode] = useState<TransitMode>(safeMode)
  const [detail, setDetail] = useState(item.transitDetail || '')
  const [duration, setDuration] = useState(item.transitDuration || '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setMode(normalizeMode(item.transitMode))
    setDetail(item.transitDetail || '')
    setDuration(item.transitDuration || '')
  }, [item.transitMode, item.transitDetail, item.transitDuration])

  const hasTransit = safeMode !== 'none' || Boolean((item.transitDetail || '').trim()) || Boolean((item.transitDuration || '').trim())
  const meta = TRANSIT_META[safeMode]

  async function handleSave() {
    setSaving(true)
    try {
      const nextMode: TransitMode = mode === 'none' && (detail.trim() || duration.trim()) ? 'walk' : mode
      await onSave({
        transitMode: nextMode,
        transitDetail: detail.trim(),
        transitDuration: duration.trim(),
      })
      setEditing(false)
    }
    finally {
      setSaving(false)
    }
  }

  if (!editing) {
    return (
      <div className="my-1 flex items-center gap-2.5 pl-3.5">
        <div className="h-5 w-0.5 rounded-full bg-border" />
        <button
          type="button"
          onClick={() => {
            if (mode === 'none')
              setMode('subway')
            setEditing(true)
          }}
          className={`group max-w-full inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-2.5 py-1 text-left text-xs transition ${
            hasTransit
              ? 'bg-canvas text-ink font-medium hover:bg-soft'
              : 'bg-transparent text-subtle hover:bg-canvas hover:text-ink'
          }`}
        >
          {hasTransit
            ? (
                <>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span className="shrink-0 font-semibold">
                    {meta.emoji}
                    {' '}
                    {meta.shortLabel}
                  </span>
                  {item.transitDetail && (
                    <span className="truncate text-muted">
                      ·
                      {' '}
                      {item.transitDetail}
                    </span>
                  )}
                  {item.transitDuration && (
                    <span className="shrink-0 rounded-full bg-surface px-1.5 py-0.5 text-[10px] text-ink font-semibold tabular-nums">
                      {item.transitDuration}
                    </span>
                  )}
                  <Pencil className="ml-0.5 h-3 w-3 shrink-0 text-subtle opacity-0 transition group-hover:opacity-100" />
                </>
              )
            : (
                <>
                  <Route className="h-3 w-3 shrink-0" />
                  <span>怎么去？点这里填地铁 / 步行路线</span>
                </>
              )}
        </button>
      </div>
    )
  }

  return (
    <div className="my-2 ml-3 border border-border rounded-2xl bg-canvas p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {TRANSIT_MODES.map((m) => {
          const mMeta = TRANSIT_META[m]
          const active = mode === m
          return (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`inline-flex cursor-pointer items-center gap-1 border-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                active ? 'bg-obsidian text-white' : 'bg-surface text-muted hover:text-ink'
              }`}
            >
              <span>{mMeta.emoji}</span>
              <span>{mMeta.shortLabel}</span>
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 mt-2.5 gap-2 sm:grid-cols-3">
        <input
          type="text"
          value={detail}
          onChange={e => setDetail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleSave()
            }
          }}
          placeholder="写坐几号线或走哪条路，如：银座线 3 站"
          className="border-0 rounded-xl bg-surface px-3 py-2 text-xs text-ink font-medium outline-none sm:col-span-2 placeholder:text-subtle"
        />
        <input
          type="text"
          value={duration}
          onChange={e => setDuration(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleSave()
            }
          }}
          placeholder="耗时，如 15分钟"
          className="border-0 rounded-xl bg-surface px-3 py-2 text-xs text-ink font-medium outline-none placeholder:text-subtle"
        />
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={async () => {
            setMode('none')
            setDetail('')
            setDuration('')
            await onSave({ transitMode: 'none', transitDetail: '', transitDuration: '' })
            setEditing(false)
          }}
          className="cursor-pointer border-0 bg-transparent px-2 py-1 text-[11px] text-muted hover:text-[#DC2626]"
        >
          清除
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="cursor-pointer border-0 rounded-full bg-surface px-3 py-1 text-xs text-muted font-medium hover:text-ink"
          >
            取消
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-obsidian px-3.5 py-1 text-xs text-white font-semibold disabled:opacity-50"
          >
            <Check className="h-3 w-3" />
            <span>{saving ? '保存中' : '保存'}</span>
          </button>
        </div>
      </div>
    </div>
  )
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
      }, 360)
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
    <div ref={wrapRef} className="relative mt-2">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submitText()
        }}
        className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition focus-within:bg-canvas hover:bg-canvas/70"
      >
        <span className="h-6 w-6 flex shrink-0 items-center justify-center rounded-full bg-canvas text-subtle">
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
              ? `添加 Day ${dayIndex + 1} 的第一站（搜景点、餐厅或酒店，选好自动标在地图上）`
              : `继续添加下一站（输入景点名自动联想，回车直接加入）`
          }
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-xs text-ink font-medium outline-none placeholder:text-subtle"
        />
        {text.trim() && (
          <button
            type="submit"
            disabled={adding}
            className="shrink-0 cursor-pointer border-0 rounded-full bg-obsidian px-3 py-1 text-[11px] text-white font-semibold disabled:opacity-50"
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
                      未搜到精确坐标，直接添加「
                      <strong className="text-ink">{text.trim()}</strong>
                      」
                    </span>
                    <span className="shrink-0 rounded-full bg-obsidian px-2.5 py-0.5 text-[10px] text-white font-semibold">
                      直接加入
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

interface DocumentStopCardProps {
  item: ItineraryItemDTO
  stopNumber: number
  dayColor: string
  trip: TripDetailDTO
  focused: boolean
  isFirst: boolean
  isLast: boolean
  onFocus: () => void
  onPatch: (patch: Record<string, unknown>) => Promise<void>
  onEditModal: () => void
  onDelete: () => void
  onMoveUp: () => void
  onMoveDown: () => void
}

function DocumentStopCard({
  item,
  stopNumber,
  dayColor,
  trip,
  focused,
  isFirst,
  isLast,
  onFocus,
  onPatch,
  onEditModal,
  onDelete,
  onMoveUp,
  onMoveDown,
}: DocumentStopCardProps) {
  const [titleDraft, setTitleDraft] = useState(item.title)
  const [timeDraft, setTimeDraft] = useState(item.startTime)
  const [notesDraft, setNotesDraft] = useState(item.notes)
  const [editingLocation, setEditingLocation] = useState(false)
  const [locationDraft, setLocationDraft] = useState(item.locationName)

  useEffect(() => {
    setTitleDraft(item.title)
  }, [item.title])

  useEffect(() => {
    setTimeDraft(item.startTime)
  }, [item.startTime])

  useEffect(() => {
    setNotesDraft(item.notes)
  }, [item.notes])

  useEffect(() => {
    setLocationDraft(item.locationName)
  }, [item.locationName])

  const meta = ACTIVITY_META[item.category] ?? ACTIVITY_META.other
  const Icon = meta.icon
  const status: ActivityStatus = item.status && item.status in ACTIVITY_STATUS_META ? item.status : 'none'
  const statusMeta = ACTIVITY_STATUS_META[status]
  const hasCoords = item.lat != null && item.lng != null
  const mapUrl = item.locationName || hasCoords
    ? buildMapUrl({ scope: trip.scope, locationName: item.locationName || item.title, lat: item.lat, lng: item.lng })
    : ''

  const statusMenuItems: MenuProps['items'] = ACTIVITY_STATUS_OPTIONS.map((st) => {
    const stMeta = ACTIVITY_STATUS_META[st]
    return {
      key: `status-${st}`,
      label: (
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: stMeta.dotColor }}
          />
          <span>{st === 'none' ? '清除状态' : stMeta.label}</span>
          {status === st && <Check className="ml-1 h-3 w-3 text-ink" />}
        </span>
      ),
      onClick: () => {
        if (st !== status)
          onPatch({ status: st })
      },
    }
  })

  const menuItems: MenuProps['items'] = [
    { key: 'edit', icon: <Pencil className="h-3.5 w-3.5" />, label: '更多设置（分类/预算/预订号）', onClick: onEditModal },
    { key: 'status', icon: <CircleCheck className="h-3.5 w-3.5" />, label: '标记状态', children: statusMenuItems },
    { key: 'up', icon: <ArrowUp className="h-3.5 w-3.5" />, label: '上移一位', disabled: isFirst, onClick: onMoveUp },
    { key: 'down', icon: <ArrowDown className="h-3.5 w-3.5" />, label: '下移一位', disabled: isLast, onClick: onMoveDown },
    { type: 'divider' },
    { key: 'delete', icon: <Trash2 className="h-3.5 w-3.5" />, label: '删除站点', danger: true, onClick: onDelete },
  ]

  function handleTitleBlur() {
    const trimmed = titleDraft.trim()
    if (!trimmed) {
      setTitleDraft(item.title)
      return
    }
    if (trimmed !== item.title)
      onPatch({ title: trimmed })
  }

  function handleTimeBlur() {
    const trimmed = timeDraft.trim()
    if (trimmed !== item.startTime)
      onPatch({ startTime: trimmed })
  }

  function handleNotesBlur() {
    if (notesDraft !== item.notes)
      onPatch({ notes: notesDraft })
  }

  function handleSelectPlace(place: PlaceSearchResultDTO) {
    setLocationDraft(place.name)
    setEditingLocation(false)
    onPatch({
      locationName: place.name,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
    })
  }

  return (
    <div
      id={`stop-${item.id}`}
      onClick={onFocus}
      className={`group border rounded-2xl px-3 py-2.5 transition-all ${
        focused
          ? 'border-obsidian/20 bg-canvas/90'
          : 'border-transparent bg-transparent hover:bg-canvas/55'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Numbered Pin matching Map */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onFocus()
          }}
          title={hasCoords ? '在地图上查看这一站' : '点右侧地点搜一下就能标在地图上'}
          style={{ backgroundColor: dayColor }}
          className="mt-0.5 h-7 w-7 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full text-xs text-white font-extrabold shadow-sm transition hover:scale-110"
        >
          {stopNumber}
        </button>

        {/* Clean Document Block */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={titleDraft}
              onChange={e => setTitleDraft(e.target.value)}
              onBlur={handleTitleBlur}
              onClick={e => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Enter')
                  (e.target as HTMLInputElement).blur()
              }}
              className={`min-w-0 flex-1 border-0 bg-transparent p-0 text-[15px] font-bold outline-none focus:underline focus:decoration-border focus:underline-offset-4 ${
                status === 'done' ? 'text-muted line-through' : 'text-ink'
              }`}
            />

            <span className="hidden items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-[11px] text-muted font-medium sm:inline-flex">
              <Icon className="h-3 w-3" />
              {meta.label}
            </span>

            {item.costEstimate > 0 && (
              <span className="shrink-0 text-xs text-ink font-bold tabular-nums">
                {formatMoney(item.costEstimate, item.currency)}
              </span>
            )}

            <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
              <button
                type="button"
                aria-label="更多操作"
                onClick={e => e.stopPropagation()}
                className="h-7 w-7 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-subtle transition hover:bg-soft hover:text-ink"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </Dropdown>
          </div>

          {/* Subtle metadata row */}
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
            <label
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-full bg-canvas/80 px-2 py-0.5 text-[11px] text-ink font-semibold"
            >
              <Clock className="h-3 w-3 text-subtle" />
              <input
                type="text"
                value={timeDraft}
                onChange={e => setTimeDraft(e.target.value)}
                onBlur={handleTimeBlur}
                placeholder="时间"
                className="w-10 border-0 bg-transparent p-0 text-[11px] text-ink font-semibold tabular-nums outline-none placeholder:text-subtle/70"
              />
            </label>

            {editingLocation
              ? (
                  <div
                    onClick={e => e.stopPropagation()}
                    className="min-w-220px flex-1 rounded-xl bg-surface px-2.5 py-1 shadow-sm ring-1 ring-border"
                  >
                    <PlaceSearchInput
                      compact
                      value={locationDraft}
                      lat={item.lat}
                      lng={item.lng}
                      near={trip.destination}
                      countryCode={trip.countryCode}
                      placeholder="搜景点名，点选即可标在地图上"
                      onChangeText={setLocationDraft}
                      onSelectPlace={handleSelectPlace}
                    />
                  </div>
                )
              : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setEditingLocation(true)
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-transparent px-1.5 py-0.5 text-xs text-muted transition hover:bg-surface hover:text-ink"
                  >
                    <MapPin className={`h-3.5 w-3.5 shrink-0 ${hasCoords ? 'text-[#059669]' : 'text-[#EA580C]'}`} />
                    <span className="max-w-200px truncate">
                      {item.locationName || '点这里搜地点标在地图上'}
                    </span>
                    {!hasCoords && (
                      <span className="rounded-full bg-[#FFF7ED] px-1.5 py-0.2 text-[10px] text-[#EA580C] font-semibold">
                        去定位
                      </span>
                    )}
                  </button>
                )}

            <Dropdown menu={{ items: statusMenuItems }} trigger={['click']} placement="bottomLeft">
              <button
                type="button"
                onClick={e => e.stopPropagation()}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                  status === 'none'
                    ? 'bg-transparent text-subtle opacity-0 hover:bg-canvas hover:text-ink group-hover:opacity-100'
                    : `${statusMeta.badgeClass} hover:opacity-85`
                }`}
              >
                {status === 'done'
                  ? <Check className="h-3 w-3 shrink-0" />
                  : (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: statusMeta.dotColor }}
                      />
                    )}
                <span>{status === 'none' ? '状态' : statusMeta.label}</span>
                <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
              </button>
            </Dropdown>

            {item.bookingRef && (
              <span className="rounded-md bg-canvas px-2 py-0.5 text-[11px] text-ink font-mono">
                {item.bookingRef}
              </span>
            )}

            {mapUrl && (
              <a
                href={mapUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  e.stopPropagation()
                  e.preventDefault()
                  void openExternalUrl(mapUrl)
                }}
                className="inline-flex items-center gap-1 rounded-full bg-canvas/80 px-2 py-0.5 text-[11px] text-ink font-semibold no-underline transition hover:bg-obsidian hover:text-white"
              >
                <Navigation className="h-3 w-3" />
                导航
              </a>
            )}
          </div>

          {/* Seamless Document Note Paragraph */}
          <div className="mt-1.5" onClick={e => e.stopPropagation()}>
            <textarea
              rows={notesDraft ? Math.min(5, Math.max(2, notesDraft.split('\n').length)) : 1}
              value={notesDraft}
              onChange={e => setNotesDraft(e.target.value)}
              onBlur={handleNotesBlur}
              placeholder="写点攻略笔记、必吃美食或拍照提醒..."
              className="w-full resize-none border-0 rounded-lg bg-transparent px-1.5 py-1 text-xs text-muted leading-relaxed outline-none transition focus:bg-surface focus:text-ink placeholder:text-subtle/60"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function ItineraryTab({
  trip,
  selectedDay: _selectedDay,
  onSelectDay,
  onAdd,
  onQuickAdd,
  onPatchItem,
  onUpdateTripNotes,
  onBatchGeocode,
  geocoding,
  onEdit,
  onDelete,
  onMove,
}: ItineraryTabProps) {
  const [mapDayFilter, setMapDayFilter] = useState<number | 'all'>('all')
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null)
  const [mobilePane, setMobilePane] = useState<'doc' | 'map'>('doc')
  const [tripNotesDraft, setTripNotesDraft] = useState(trip.notes || '')

  useEffect(() => {
    setTripNotesDraft(trip.notes || '')
  }, [trip.notes])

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

  const scrollToDay = useCallback((dayIndex: number) => {
    onSelectDay(dayIndex)
    setMapDayFilter(dayIndex)
    const el = document.getElementById(`day-section-${dayIndex}`)
    if (el)
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [onSelectDay])

  const handleSelectFromMap = useCallback((item: ItineraryItemDTO) => {
    setFocusedItemId(item.id)
    onSelectDay(item.dayIndex)
    const el = document.getElementById(`stop-${item.id}`)
    if (el)
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [onSelectDay])

  return (
    <div className="flex flex-col gap-3.5">
      {/* Clean Single-Row Day Outline + Mobile Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setMapDayFilter('all')}
            className={`shrink-0 cursor-pointer border-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              mapDayFilter === 'all'
                ? 'bg-obsidian text-white shadow-sm'
                : 'bg-surface text-muted hover:text-ink'
            }`}
          >
            全部
            {' '}
            {dayCount}
            {' '}
            天
          </button>

          {Array.from({ length: dayCount }, (_, idx) => {
            const dateStr = getDateForDayIndex(trip.startDate, idx)
            const count = itemsByDay.get(idx)?.length ?? 0
            const active = mapDayFilter === idx
            const color = getDayColor(idx)
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => scrollToDay(idx)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-obsidian text-white shadow-sm'
                    : 'bg-surface text-ink hover:bg-soft'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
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

        {/* Mobile / Tablet View Toggle */}
        <div className="flex items-center gap-1 rounded-full bg-surface p-1 shadow-[0_2px_10px_rgba(17,17,17,0.04)] lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane('doc')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              mobilePane === 'doc' ? 'bg-obsidian text-white' : 'bg-transparent text-muted'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>路书</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('map')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              mobilePane === 'map' ? 'bg-obsidian text-white' : 'bg-transparent text-muted'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>地图</span>
          </button>
        </div>
      </div>

      {/* Split Workspace: Left Unified White Document + Right Sticky Route Map */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left: Unified Notion-Style Roadbook Paper */}
        <article
          className={`d-card p-5 lg:col-span-7 sm:p-6 ${mobilePane === 'map' ? 'hidden lg:block' : 'block'}`}
        >
          {/* Seamless Document Intro */}
          <textarea
            rows={tripNotesDraft ? Math.min(4, Math.max(2, tripNotesDraft.split('\n').length)) : 1}
            value={tripNotesDraft}
            onChange={e => setTripNotesDraft(e.target.value)}
            onBlur={() => {
              if (tripNotesDraft !== (trip.notes || ''))
                onUpdateTripNotes(tripNotesDraft)
            }}
            placeholder="写几句行程总览、住在哪一片或交通卡提醒（选填）..."
            className="w-full resize-none border-0 rounded-xl bg-transparent px-1 py-1 text-xs text-muted leading-relaxed outline-none transition focus:bg-canvas focus:px-3 focus:py-2 focus:text-ink placeholder:text-subtle"
          />

          {/* Continuous Day Chapters inside one clean document */}
          <div className="mt-3 divide-y divide-soft">
            {Array.from({ length: dayCount }, (_, dayIdx) => {
              const dateStr = getDateForDayIndex(trip.startDate, dayIdx)
              const weekday = WEEKDAYS[dayjs(dateStr).day()]
              const dayItems = itemsByDay.get(dayIdx) ?? []
              const dayColor = getDayColor(dayIdx)
              const dayCost = dayItems.reduce((sum, it) => sum + (it.costEstimate || 0), 0)

              return (
                <section
                  key={dateStr}
                  id={`day-section-${dayIdx}`}
                  className={`scroll-mt-4 ${dayIdx === 0 ? 'pb-5' : 'py-5'}  ${dayIdx === dayCount - 1 ? 'pb-1' : ''}`}
                >
                  {/* Clean Chapter Heading */}
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        style={{ backgroundColor: dayColor }}
                        className="h-6.5 inline-flex items-center justify-center rounded-full px-2.5 text-xs text-white font-extrabold"
                      >
                        Day
                        {' '}
                        {dayIdx + 1}
                      </span>
                      <h2 className="m-0 text-sm text-ink font-bold tabular-nums">
                        {dateStr.slice(5).replace('-', '月')}
                        日
                        <span className="ml-1.5 text-xs text-muted font-medium">{weekday}</span>
                      </h2>
                      {dayCost > 0 && (
                        <span className="text-[11px] text-subtle font-medium tabular-nums">
                          · 约
                          {' '}
                          {formatMoney(dayCost, trip.baseCurrency)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {dayItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDay(dayIdx)
                            setMapDayFilter(dayIdx)
                            setMobilePane('map')
                          }}
                          className="cursor-pointer border-0 rounded-full bg-transparent px-2.5 py-1 text-[11px] text-muted font-semibold transition hover:bg-canvas hover:text-ink"
                        >
                          只看当天
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onAdd(dayIdx)}
                        className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-canvas px-2.5 py-1 text-[11px] text-ink font-semibold transition hover:bg-obsidian hover:text-white"
                      >
                        <Plus className="h-3 w-3" />
                        <span>详细添加</span>
                      </button>
                    </div>
                  </div>

                  {/* Stops + Between-Stop Transit Connectors */}
                  {dayItems.length > 0 && (
                    <div className="flex flex-col">
                      {dayItems.map((item, idx) => (
                        <div key={item.id}>
                          {idx > 0 && (
                            <TransitConnector
                              item={item}
                              onSave={patch => onPatchItem(item.id, patch)}
                            />
                          )}
                          <DocumentStopCard
                            item={item}
                            stopNumber={idx + 1}
                            dayColor={dayColor}
                            trip={trip}
                            focused={focusedItemId === item.id}
                            isFirst={idx === 0}
                            isLast={idx === dayItems.length - 1}
                            onFocus={() => {
                              setFocusedItemId(item.id)
                              onSelectDay(dayIdx)
                            }}
                            onPatch={patch => onPatchItem(item.id, patch)}
                            onEditModal={() => onEdit(item)}
                            onDelete={() => onDelete(item.id)}
                            onMoveUp={() => onMove(dayIdx, idx, -1, dayItems)}
                            onMoveDown={() => onMove(dayIdx, idx, 1, dayItems)}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Instant Autocomplete Quick-Add Line */}
                  <QuickPlaceAddBar
                    dayIndex={dayIdx}
                    nextStopNumber={dayItems.length + 1}
                    destination={trip.destination}
                    countryCode={trip.countryCode}
                    onAddStop={(title, place) => onQuickAdd(dayIdx, title, dayItems.length, place)}
                  />
                </section>
              )
            })}
          </div>
        </article>

        {/* Right: Truly Sticky Interactive Route Map */}
        <div
          className={`lg:sticky lg:top-4 lg:col-span-5 lg:h-[calc(100dvh-2rem)] ${
            mobilePane === 'doc' ? 'hidden lg:block' : 'block h-[72dvh]'
          }`}
        >
          <ItineraryMap
            trip={trip}
            activeDay={mapDayFilter}
            onChangeActiveDay={setMapDayFilter}
            focusedItemId={focusedItemId}
            onSelectItem={handleSelectFromMap}
            onBatchGeocode={() => onBatchGeocode(mapDayFilter)}
            geocoding={geocoding}
          />
        </div>
      </div>
    </div>
  )
}
