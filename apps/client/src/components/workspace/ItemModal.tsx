import type { ActivityCategory, ActivityStatus, ItineraryItemDTO, PlaceSearchResultDTO, TransitMode } from '@travelme/shared'
import type { Dayjs } from 'dayjs'
import { InputNumber, TimePicker } from 'antd'
import dayjs from 'dayjs'
import { CircleCheck, Clock, Compass, FileText, MapPin, Route, Ticket, Wallet } from 'lucide-react'
import { useState } from 'react'
import { ACTIVITY_META, ACTIVITY_STATUS_META, ACTIVITY_STATUS_OPTIONS, TRANSIT_META } from '../../lib/constants'
import { SheetModal } from '../ui/SheetModal'
import { PlaceSearchInput } from './PlaceSearchInput'

interface ItemModalProps {
  dayIndex: number
  baseCurrency: string
  timezone: string
  destination: string
  countryCode: string
  editingItem: ItineraryItemDTO | null
  defaultSortOrder: number
  onClose: () => void
  onSave: (payload: Record<string, unknown>, editingId: string | null) => Promise<void>
}

const TRANSIT_OPTIONS: TransitMode[] = ['none', 'subway', 'walk', 'bus', 'taxi', 'train', 'drive', 'ferry']

export function ItemModal({
  dayIndex,
  baseCurrency,
  timezone,
  destination,
  countryCode,
  editingItem,
  defaultSortOrder,
  onClose,
  onSave,
}: ItemModalProps) {
  const [category, setCategory] = useState<ActivityCategory>(editingItem?.category || 'sightseeing')
  const [status, setStatus] = useState<ActivityStatus>(editingItem?.status || 'none')
  const [title, setTitle] = useState(editingItem?.title || '')
  const [startTime, setStartTime] = useState<Dayjs | null>(
    () => (editingItem?.startTime ? dayjs(editingItem.startTime, 'HH:mm') : dayjs('10:00', 'HH:mm')),
  )
  const [endTime, setEndTime] = useState<Dayjs | null>(
    () => (editingItem?.endTime ? dayjs(editingItem.endTime, 'HH:mm') : null),
  )
  const [locationName, setLocationName] = useState(editingItem?.locationName || '')
  const [address, setAddress] = useState(editingItem?.address || '')
  const [lat, setLat] = useState<number | null>(editingItem?.lat ?? null)
  const [lng, setLng] = useState<number | null>(editingItem?.lng ?? null)
  const [transitMode, setTransitMode] = useState<TransitMode>(editingItem?.transitMode || 'none')
  const [transitDetail, setTransitDetail] = useState(editingItem?.transitDetail || '')
  const [transitDuration, setTransitDuration] = useState(editingItem?.transitDuration || '')
  const [bookingRef, setBookingRef] = useState(editingItem?.bookingRef || '')
  const [costEstimate, setCostEstimate] = useState<number | null>(editingItem?.costEstimate || null)
  const [notes, setNotes] = useState(editingItem?.notes || '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const currency = editingItem?.currency || baseCurrency

  function handleSelectPlace(place: PlaceSearchResultDTO) {
    setLocationName(place.name)
    setAddress(place.address)
    setLat(place.lat)
    setLng(place.lng)
    if (!title.trim())
      setTitle(place.name)
  }

  async function handleSubmit() {
    const resolvedTitle = title.trim() || locationName.trim()
    if (!resolvedTitle) {
      setError('请输入地点或安排名称')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await onSave(
        {
          dayIndex: editingItem ? editingItem.dayIndex : dayIndex,
          sortOrder: editingItem ? editingItem.sortOrder : defaultSortOrder,
          title: resolvedTitle,
          category,
          status,
          startTime: startTime ? startTime.format('HH:mm') : '',
          endTime: endTime ? endTime.format('HH:mm') : '',
          timezone,
          locationName: locationName.trim() || resolvedTitle,
          address: address.trim(),
          lat,
          lng,
          transitMode,
          transitDetail: transitDetail.trim(),
          transitDuration: transitDuration.trim(),
          bookingRef: bookingRef.trim(),
          costEstimate: Number(costEstimate) || 0,
          currency,
          notes: notes.trim(),
        },
        editingItem?.id ?? null,
      )
      onClose()
    }
    finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetModal
      title={editingItem ? '编辑' : `Day ${dayIndex + 1}`}
      mutedTitle={editingItem ? '行程安排' : '添加安排'}
      onClose={onClose}
      maxWidth={520}
      footer={(
        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmit}
          className="h-12.5 w-full d-btn-black text-[15px]"
        >
          {submitting ? '正在保存...' : '保存安排'}
        </button>
      )}
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="rounded-2xl bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        {/* Borderless Category Pills */}
        <div className="flex flex-wrap gap-1.5 pb-1">
          {(Object.entries(ACTIVITY_META) as Array<[ActivityCategory, typeof ACTIVITY_META[ActivityCategory]]>).map(([k, v]) => {
            const Icon = v.icon
            const active = category === k
            return (
              <button
                key={k}
                type="button"
                onClick={() => setCategory(k)}
                className={`px-3 py-1.5 text-xs font-semibold ${active ? 'd-pill-active' : 'd-pill-inactive'}`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{v.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-3.5 d-row">
          <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <MapPin className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-subtle font-medium">地点位置</div>
            <PlaceSearchInput
              value={locationName}
              lat={lat}
              lng={lng}
              near={destination}
              countryCode={countryCode}
              placeholder="搜景点、餐厅、车站或酒店..."
              onChangeText={setLocationName}
              onSelectPlace={handleSelectPlace}
              onClearCoords={() => {
                setLat(null)
                setLng(null)
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-3.5 d-row">
          <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <Compass className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-subtle font-medium">安排名称</div>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder={locationName.trim() || '例如：浅草寺 / 航班 CA927'}
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-sm text-ink font-semibold outline-none placeholder:text-subtle/70 placeholder:font-normal"
            />
          </div>
        </div>

        <div className="flex items-center gap-3.5 d-row">
          <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <CircleCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-subtle font-medium">预订 / 确认状态</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ACTIVITY_STATUS_OPTIONS.map((st) => {
                const meta = ACTIVITY_STATUS_META[st]
                const active = status === st
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-obsidian text-white'
                        : 'bg-canvas text-muted hover:text-ink'
                    }`}
                  >
                    {st !== 'none' && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: active ? '#FFFFFF' : meta.dotColor }}
                      />
                    )}
                    <span>{meta.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 d-row">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Route className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">前往交通</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TRANSIT_OPTIONS.map((mode) => {
                  const meta = TRANSIT_META[mode]
                  const active = transitMode === mode
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTransitMode(mode)}
                      className={`inline-flex cursor-pointer items-center gap-1 border-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-obsidian text-white'
                          : 'bg-canvas text-muted hover:text-ink'
                      }`}
                    >
                      <span>{meta.emoji}</span>
                      <span>{mode === 'none' ? '不标注' : meta.shortLabel}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {transitMode !== 'none' && (
            <div className="grid grid-cols-1 gap-2 pl-12 sm:grid-cols-3">
              <input
                type="text"
                value={transitDetail}
                onChange={e => setTransitDetail(e.target.value)}
                placeholder="例如：银座线 3 站"
                className="border-0 rounded-xl bg-canvas px-3 py-2 text-xs text-ink font-medium outline-none sm:col-span-2 placeholder:text-subtle/80"
              />
              <input
                type="text"
                value={transitDuration}
                onChange={e => setTransitDuration(e.target.value)}
                placeholder="耗时，如 15分钟"
                className="border-0 rounded-xl bg-canvas px-3 py-2 text-xs text-ink font-medium outline-none placeholder:text-subtle/80"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="sheet-inline-control flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Clock className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">开始时间</div>
              <TimePicker format="HH:mm" value={startTime} onChange={setStartTime} className="w-full" placeholder="选择" />
            </div>
          </div>

          <div className="sheet-inline-control flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Clock className="h-4 w-4 text-subtle" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">结束时间</div>
              <TimePicker format="HH:mm" value={endTime} onChange={setEndTime} className="w-full" placeholder="选填" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Ticket className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">预订号 / 航班号</div>
              <input
                type="text"
                value={bookingRef}
                onChange={e => setBookingRef(e.target.value)}
                placeholder="选填"
                className="mt-0.5 w-full border-0 bg-transparent p-0 text-sm text-ink font-semibold outline-none placeholder:text-subtle/70 placeholder:font-normal"
              />
            </div>
          </div>

          <div className="sheet-inline-control flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Wallet className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">
                预算 (
                {currency}
                )
              </div>
              <InputNumber min={0} step={10} value={costEstimate} onChange={setCostEstimate} className="!w-full" placeholder="0" />
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3.5 d-row">
          <span className="mt-0.5 h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-subtle font-medium">路书笔记</div>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="路线贴士、预约信息、拍照机位..."
              className="mt-0.5 w-full resize-none border-0 bg-transparent p-0 text-sm text-ink font-medium outline-none placeholder:text-subtle/70 placeholder:font-normal"
            />
          </div>
        </div>
      </div>
    </SheetModal>
  )
}
