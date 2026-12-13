import type { ActivityStatus, ItineraryItemDTO, PlaceSearchResultDTO, TransitMode, TripDetailDTO } from '@travelme/shared'
import { buildMapUrl, getDateForDayIndex, getTripDayCount } from '@travelme/shared'
import { Drawer } from 'antd'
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Check,
  Clock,
  Copy,
  FileText,
  MapPin,
  Navigation,
  Pencil,
  Route,
  Ticket,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { openExternalUrl } from '../../lib/api'
import {
  ACTIVITY_META,
  ACTIVITY_STATUS_META,
  ACTIVITY_STATUS_OPTIONS,
  formatMoney,
  getDayColor,
  TRANSIT_META,
} from '../../lib/constants'
import { PlaceSearchInput } from './PlaceSearchInput'

interface StopDetailDrawerProps {
  item: ItineraryItemDTO | null
  stopNumber: number
  trip: TripDetailDTO
  canEdit: boolean
  isFirst: boolean
  isLast: boolean
  onClose: () => void
  onPatch: (itemId: string, patch: Record<string, unknown>) => Promise<void>
  onEditFull: (item: ItineraryItemDTO) => void
  onDelete: (itemId: string) => void
  onMoveUp: () => void
  onMoveDown: () => void
  onMoveToDay: (itemId: string, targetDayIndex: number) => Promise<void>
  onCopy: (text: string, label: string) => void
}

const TRANSIT_MODES: TransitMode[] = ['subway', 'walk', 'bus', 'taxi', 'train', 'drive', 'ferry']

function normalizeMode(mode?: TransitMode | string): TransitMode {
  if (mode && mode in TRANSIT_META)
    return mode as TransitMode
  return 'none'
}

export function StopDetailDrawer({
  item,
  stopNumber,
  trip,
  canEdit,
  isFirst,
  isLast,
  onClose,
  onPatch,
  onEditFull,
  onDelete,
  onMoveUp,
  onMoveDown,
  onMoveToDay,
  onCopy,
}: StopDetailDrawerProps) {
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 1024 : false))
  const [notesDraft, setNotesDraft] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [editingLocation, setEditingLocation] = useState(false)
  const [locationDraft, setLocationDraft] = useState('')
  const [editingTransit, setEditingTransit] = useState(false)
  const [transitMode, setTransitMode] = useState<TransitMode>('none')
  const [transitDetail, setTransitDetail] = useState('')
  const [transitDuration, setTransitDuration] = useState('')
  const [savingTransit, setSavingTransit] = useState(false)
  const [showDayPicker, setShowDayPicker] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)')
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    setIsMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!item)
      return
    setNotesDraft(item.notes || '')
    setLocationDraft(item.locationName || '')
    setEditingLocation(false)
    setTransitMode(normalizeMode(item.transitMode))
    setTransitDetail(item.transitDetail || '')
    setTransitDuration(item.transitDuration || '')
    setEditingTransit(false)
    setShowDayPicker(false)
  }, [item])

  if (!item)
    return null

  const dayCount = getTripDayCount(trip.startDate, trip.endDate)
  const dayColor = getDayColor(item.dayIndex)
  const meta = ACTIVITY_META[item.category] ?? ACTIVITY_META.other
  const CategoryIcon = meta.icon
  const status: ActivityStatus = item.status && item.status in ACTIVITY_STATUS_META ? item.status : 'none'
  const hasCoords = item.lat != null && item.lng != null
  const mapUrl = item.locationName || hasCoords
    ? buildMapUrl({ scope: trip.scope, locationName: item.locationName || item.title, lat: item.lat, lng: item.lng })
    : ''
  const safeTransitMode = normalizeMode(item.transitMode)
  const transitMeta = TRANSIT_META[safeTransitMode]
  const hasTransit = safeTransitMode !== 'none' || Boolean(item.transitDetail?.trim()) || Boolean(item.transitDuration?.trim())
  const notesDirty = notesDraft !== (item.notes || '')

  async function handleSaveNotes() {
    if (!item || !notesDirty)
      return
    setSavingNotes(true)
    try {
      await onPatch(item.id, { notes: notesDraft })
    }
    finally {
      setSavingNotes(false)
    }
  }

  async function handleSelectPlace(place: PlaceSearchResultDTO) {
    if (!item)
      return
    setLocationDraft(place.name)
    setEditingLocation(false)
    await onPatch(item.id, {
      locationName: place.name,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
    })
  }

  async function handleSaveTransit() {
    if (!item)
      return
    setSavingTransit(true)
    try {
      const nextMode: TransitMode = transitMode === 'none' && (transitDetail.trim() || transitDuration.trim())
        ? 'walk'
        : transitMode
      await onPatch(item.id, {
        transitMode: nextMode,
        transitDetail: transitDetail.trim(),
        transitDuration: transitDuration.trim(),
      })
      setEditingTransit(false)
    }
    finally {
      setSavingTransit(false)
    }
  }

  return (
    <Drawer
      open={Boolean(item)}
      onClose={onClose}
      placement={isMobile ? 'bottom' : 'right'}
      width={isMobile ? undefined : 440}
      height={isMobile ? '84dvh' : undefined}
      closable={false}
      styles={{
        wrapper: isMobile
          ? { borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' }
          : undefined,
        body: { padding: 0, display: 'flex', flexDirection: 'column', background: '#F4F5F7' },
      }}
    >
      {/* Sticky Drawer Header */}
      <div className="flex items-start justify-between gap-3 border-b border-border/70 bg-surface px-5 pb-4 pt-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted font-medium">
            <span
              style={{ backgroundColor: dayColor }}
              className="h-5.5 inline-flex items-center justify-center rounded-full px-2 text-[11px] text-white font-bold tabular-nums"
            >
              Day
              {' '}
              {item.dayIndex + 1}
              {' · #'}
              {stopNumber}
            </span>
            <span className="inline-flex items-center gap-1 text-muted">
              <CategoryIcon className="h-3.5 w-3.5" />
              {meta.label}
            </span>
            {item.startTime && (
              <span className="inline-flex items-center gap-1 text-ink font-semibold tabular-nums">
                <Clock className="h-3 w-3 text-subtle" />
                {item.startTime}
                {item.endTime ? ` – ${item.endTime}` : ''}
              </span>
            )}
          </div>
          <h2 className="m-0 mt-2 text-lg text-ink font-bold leading-snug">
            {item.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭详情"
          className="h-8.5 w-8.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-canvas text-ink transition hover:bg-soft"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="no-scrollbar flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
        {/* Status Selector */}
        {canEdit && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ACTIVITY_STATUS_OPTIONS.map((st) => {
              const stMeta = ACTIVITY_STATUS_META[st]
              const active = status === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    if (st !== status)
                      onPatch(item.id, { status: st })
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-obsidian text-white'
                      : 'bg-surface text-muted shadow-[0_1px_4px_rgba(17,17,17,0.04)] hover:text-ink'
                  }`}
                >
                  {st === 'done'
                    ? <Check className="h-3 w-3" />
                    : (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: active ? '#FFFFFF' : stMeta.dotColor }}
                        />
                      )}
                  <span>{st === 'none' ? '未标记' : stMeta.label}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Unified Key Info Card (Single container + hairlines, zero over-carding) */}
        <div className="overflow-hidden d-card divide-y divide-soft">
          {/* Location Row */}
          <div className="px-4 py-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex flex-1 items-start gap-2.5">
                <MapPin className={`mt-0.5 h-4 w-4 shrink-0 ${hasCoords ? 'text-[#059669]' : 'text-[#EA580C]'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-subtle font-medium">地点位置</div>
                  {editingLocation
                    ? (
                        <div className="mt-1.5">
                          <PlaceSearchInput
                            compact
                            value={locationDraft}
                            lat={item.lat}
                            lng={item.lng}
                            near={trip.destination}
                            countryCode={trip.countryCode}
                            placeholder="搜索景点、车站或酒店名称"
                            onChangeText={setLocationDraft}
                            onSelectPlace={handleSelectPlace}
                          />
                        </div>
                      )
                    : (
                        <>
                          <div className="mt-0.5 text-sm text-ink font-semibold">
                            {item.locationName || '未设置地点'}
                          </div>
                          {item.address && (
                            <div className="mt-0.5 text-xs text-muted leading-relaxed">
                              {item.address}
                            </div>
                          )}
                        </>
                      )}
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEditingLocation(v => !v)}
                  className="shrink-0 cursor-pointer border-0 rounded-full bg-canvas px-2.5 py-1 text-[11px] text-ink font-semibold transition hover:bg-soft"
                >
                  {editingLocation ? '取消' : (hasCoords ? '更改' : '去定位')}
                </button>
              )}
            </div>
          </div>

          {/* Transit from previous stop */}
          {stopNumber > 1 && (
            <div className="px-4 py-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex flex-1 items-start gap-2.5">
                  <Route className="mt-0.5 h-4 w-4 shrink-0 text-subtle" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-subtle font-medium">从上一站前往</div>
                    {!editingTransit
                      ? (
                          hasTransit
                            ? (
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-ink font-semibold">
                                  <span>
                                    {transitMeta.emoji}
                                    {' '}
                                    {transitMeta.shortLabel}
                                  </span>
                                  {item.transitDuration && (
                                    <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-ink font-semibold tabular-nums">
                                      {item.transitDuration}
                                    </span>
                                  )}
                                  {item.transitDetail && (
                                    <div className="w-full text-xs text-muted font-normal leading-relaxed">
                                      {item.transitDetail}
                                    </div>
                                  )}
                                </div>
                              )
                            : (
                                <div className="mt-0.5 text-xs text-subtle">未填写交通衔接方式</div>
                              )
                        )
                      : (
                          <div className="mt-2 space-y-2">
                            <div className="flex flex-wrap gap-1.5">
                              {TRANSIT_MODES.map((m) => {
                                const mMeta = TRANSIT_META[m]
                                const active = transitMode === m
                                return (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setTransitMode(m)}
                                    className={`inline-flex cursor-pointer items-center gap-1 border-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                      active ? 'bg-obsidian text-white' : 'bg-canvas text-muted hover:text-ink'
                                    }`}
                                  >
                                    <span>{mMeta.emoji}</span>
                                    <span>{mMeta.shortLabel}</span>
                                  </button>
                                )
                              })}
                            </div>
                            <input
                              type="text"
                              value={transitDetail}
                              onChange={e => setTransitDetail(e.target.value)}
                              placeholder="坐几号线或步行路线，如：银座线 3 站"
                              className="w-full border-0 rounded-xl bg-canvas px-3 py-2 text-xs text-ink outline-none placeholder:text-subtle"
                            />
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={transitDuration}
                                onChange={e => setTransitDuration(e.target.value)}
                                placeholder="耗时，如 15分钟"
                                className="flex-1 border-0 rounded-xl bg-canvas px-3 py-2 text-xs text-ink outline-none placeholder:text-subtle"
                              />
                              <button
                                type="button"
                                disabled={savingTransit}
                                onClick={handleSaveTransit}
                                className="cursor-pointer border-0 rounded-full bg-obsidian px-3.5 py-2 text-xs text-white font-semibold disabled:opacity-50"
                              >
                                {savingTransit ? '保存中' : '保存'}
                              </button>
                            </div>
                          </div>
                        )}
                  </div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!editingTransit && transitMode === 'none')
                        setTransitMode('subway')
                      setEditingTransit(v => !v)
                    }}
                    className="shrink-0 cursor-pointer border-0 rounded-full bg-canvas px-2.5 py-1 text-[11px] text-ink font-semibold transition hover:bg-soft"
                  >
                    {editingTransit ? '取消' : (hasTransit ? '修改' : '添加')}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Booking Ref */}
          {item.bookingRef && (
            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <Ticket className="h-4 w-4 shrink-0 text-subtle" />
                <div>
                  <div className="text-[11px] text-subtle font-medium">预订号 / 航班号</div>
                  <div className="mt-0.5 text-sm text-ink font-semibold font-mono">{item.bookingRef}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCopy(item.bookingRef, '预订号')}
                className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-canvas px-2.5 py-1 text-[11px] text-ink font-semibold transition hover:bg-soft"
              >
                <Copy className="h-3 w-3" />
                <span>复制</span>
              </button>
            </div>
          )}

          {/* Cost Estimate */}
          {item.costEstimate > 0 && (
            <div className="flex items-center gap-2.5 px-4 py-3.5">
              <Wallet className="h-4 w-4 shrink-0 text-subtle" />
              <div>
                <div className="text-[11px] text-subtle font-medium">预估费用</div>
                <div className="mt-0.5 text-sm text-ink font-bold tabular-nums">
                  {formatMoney(item.costEstimate, item.currency)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Full Strategy / Notes Card */}
        <div className="d-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-muted font-semibold">
              <FileText className="h-3.5 w-3.5 text-subtle" />
              <span>攻略与详细备注</span>
            </div>
            {canEdit && notesDirty && (
              <button
                type="button"
                disabled={savingNotes}
                onClick={handleSaveNotes}
                className="cursor-pointer border-0 rounded-full bg-obsidian px-3 py-1 text-[11px] text-white font-semibold disabled:opacity-50"
              >
                {savingNotes ? '保存中...' : '保存备注'}
              </button>
            )}
          </div>
          {canEdit
            ? (
                <textarea
                  rows={6}
                  value={notesDraft}
                  onChange={e => setNotesDraft(e.target.value)}
                  onBlur={handleSaveNotes}
                  placeholder="记录时间说明、换乘细节、必吃美食、门票攻略或预约注意事项..."
                  className="w-full resize-y border-0 rounded-xl bg-canvas/70 p-3 text-sm text-ink leading-relaxed outline-none transition focus:bg-canvas placeholder:text-subtle"
                />
              )
            : (
                <div className="whitespace-pre-wrap text-sm text-ink leading-relaxed">
                  {item.notes || '暂无详细备注'}
                </div>
              )}
        </div>

        {/* Move / Reorder / Delete Quick Tools */}
        {canEdit && (
          <div className="d-card p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isFirst}
                onClick={onMoveUp}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-0 rounded-xl bg-canvas px-3 py-2 text-xs text-ink font-semibold transition disabled:cursor-not-allowed hover:bg-soft disabled:opacity-40"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                <span>上移</span>
              </button>
              <button
                type="button"
                disabled={isLast}
                onClick={onMoveDown}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-0 rounded-xl bg-canvas px-3 py-2 text-xs text-ink font-semibold transition disabled:cursor-not-allowed hover:bg-soft disabled:opacity-40"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                <span>下移</span>
              </button>
              {dayCount > 1 && (
                <button
                  type="button"
                  onClick={() => setShowDayPicker(v => !v)}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-0 rounded-xl bg-canvas px-3 py-2 text-xs text-ink font-semibold transition hover:bg-soft"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  <span>移到其他天</span>
                </button>
              )}
            </div>

            {showDayPicker && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-soft pt-2.5">
                {Array.from({ length: dayCount }, (_, idx) => {
                  const isCurrent = idx === item.dayIndex
                  const dateStr = getDateForDayIndex(trip.startDate, idx)
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      disabled={isCurrent}
                      onClick={async () => {
                        await onMoveToDay(item.id, idx)
                        setShowDayPicker(false)
                        onClose()
                      }}
                      className={`cursor-pointer border-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        isCurrent
                          ? 'bg-obsidian text-white opacity-50 cursor-not-allowed'
                          : 'bg-canvas text-ink hover:bg-obsidian hover:text-white'
                      }`}
                    >
                      Day
                      {' '}
                      {idx + 1}
                      {' · '}
                      {dateStr.slice(5)}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="safe-bottom-bar flex items-center gap-2 border-t border-border/70 bg-surface px-4 pt-3">
        {mapUrl && (
          <a
            href={mapUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => {
              e.preventDefault()
              void openExternalUrl(mapUrl)
            }}
            className="h-11 d-btn-black flex-1 text-sm no-underline"
          >
            <Navigation className="h-4 w-4" />
            <span>打开地图导航</span>
          </a>
        )}
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              onClose()
              onEditFull(item)
            }}
            className={`h-11 d-btn-white text-sm ring-1 ring-border ${mapUrl ? 'px-4' : 'flex-1'}`}
          >
            <Pencil className="h-4 w-4" />
            <span>编辑</span>
          </button>
        )}
        {canEdit && (
          <button
            type="button"
            aria-label="删除站点"
            onClick={() => {
              onDelete(item.id)
              onClose()
            }}
            className="h-11 w-11 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-canvas text-muted transition hover:bg-[#FEE2E2] hover:text-[#DC2626]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </Drawer>
  )
}
