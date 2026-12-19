import type { ActivityCategory, ActivityStatus, ItineraryItemDTO, PlaceSearchResultDTO, TransitMode } from '@travelme/shared'
import { useState } from 'react'
import { ACTIVITY_META, ACTIVITY_STATUS_META, ACTIVITY_STATUS_OPTIONS, TRANSIT_META } from '../../lib/constants'
import { AppInputNumber, AppSelect } from '../ui/Controls'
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
  const [startTime, setStartTime] = useState<string>(editingItem?.startTime || '10:00')
  const [endTime, setEndTime] = useState<string>(editingItem?.endTime || '')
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
          startTime,
          endTime,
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
      title={editingItem ? '编辑行程安排' : `Day ${dayIndex + 1} · 添加安排`}
      onClose={onClose}
      maxWidth={520}
      footer={(
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9.5 d-btn-white px-4 text-xs">
            取消
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="h-9.5 d-btn-black px-5 text-xs font-semibold"
          >
            {submitting ? '正在保存...' : '保存安排'}
          </button>
        </div>
      )}
    >
      <div className="flex flex-col gap-4">
        {error && (
          <div className="border border-[#FECACA] rounded-lg bg-[#FEF2F2] px-3.5 py-2 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        {/* Category + Status in one compact row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">类别</label>
            <AppSelect
              value={category}
              onChange={val => setCategory(val as ActivityCategory)}
              className="h-9.5 w-full"
              options={(Object.entries(ACTIVITY_META) as Array<[ActivityCategory, typeof ACTIVITY_META[ActivityCategory]]>).map(([k, v]) => ({
                value: k,
                label: v.label,
              }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">预订状态</label>
            <AppSelect
              value={status}
              onChange={val => setStatus(val as ActivityStatus)}
              className="h-9.5 w-full"
              options={ACTIVITY_STATUS_OPTIONS.map(st => ({
                value: st,
                label: ACTIVITY_STATUS_META[st].label,
              }))}
            />
          </div>
        </div>

        {/* Location */}
        <div>
          <label className="mb-1.5 block text-xs text-ink font-medium">地点位置</label>
          <div className="border border-border rounded-lg border-solid bg-surface px-3 py-2 focus-within:border-ink">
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

        {/* Title */}
        <div>
          <label className="mb-1.5 block text-xs text-ink font-medium">安排名称</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder={locationName.trim() || '例如：浅草寺 / 航班 CA927'}
            className="h-9.5 w-full border border-border rounded-lg border-solid bg-surface px-3 text-sm text-ink outline-none transition focus:border-ink placeholder:text-subtle"
          />
        </div>

        {/* Start & End Time */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">开始时间</label>
            <input
              type="time"
              value={startTime}
              onChange={e => setStartTime(e.target.value)}
              className="tm-glass-input h-9.5 w-full border border-border rounded-[14px] bg-surface px-3 text-sm text-ink font-medium tabular-nums outline-none focus:border-obsidian"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">结束时间</label>
            <input
              type="time"
              value={endTime}
              onChange={e => setEndTime(e.target.value)}
              className="tm-glass-input h-9.5 w-full border border-border rounded-[14px] bg-surface px-3 text-sm text-ink font-medium tabular-nums outline-none focus:border-obsidian"
            />
          </div>
        </div>

        {/* Transit Mode (Unified Lucide icons, zero native Emoji) */}
        <div className="border-t border-border pt-3.5">
          <label className="mb-2 block text-xs text-ink font-medium">前往交通</label>
          <div className="flex flex-wrap gap-1.5">
            {TRANSIT_OPTIONS.map((mode) => {
              const meta = TRANSIT_META[mode]
              const Icon = meta.icon
              const active = transitMode === mode
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTransitMode(mode)}
                  className={`px-2.5 py-1 text-xs font-medium ${active ? 'd-pill-active' : 'd-pill-inactive'}`}
                >
                  {mode !== 'none' && <Icon className="h-3.5 w-3.5" />}
                  <span>{mode === 'none' ? '不标注' : meta.shortLabel}</span>
                </button>
              )
            })}
          </div>

          {transitMode !== 'none' && (
            <div className="grid grid-cols-1 mt-2.5 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={transitDetail}
                onChange={e => setTransitDetail(e.target.value)}
                placeholder="例如：银座线 3 站"
                className="h-9 border border-border rounded-lg bg-surface px-3 text-xs text-ink outline-none sm:col-span-2 focus:border-ink placeholder:text-subtle"
              />
              <input
                type="text"
                value={transitDuration}
                onChange={e => setTransitDuration(e.target.value)}
                placeholder="耗时，如 15分钟"
                className="h-9 border border-border rounded-lg bg-surface px-3 text-xs text-ink outline-none focus:border-ink placeholder:text-subtle"
              />
            </div>
          )}
        </div>

        {/* Booking Ref + Cost */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">预订号 / 航班号</label>
            <input
              type="text"
              value={bookingRef}
              onChange={e => setBookingRef(e.target.value)}
              placeholder="选填"
              className="h-9.5 w-full border border-border rounded-lg border-solid bg-surface px-3 text-sm text-ink outline-none transition focus:border-ink placeholder:text-subtle"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">
              预算 (
              {currency}
              )
            </label>
            <AppInputNumber
              min={0}
              step={10}
              value={costEstimate}
              onChange={setCostEstimate}
              placeholder="0"
              className="h-9.5 w-full"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="mb-1.5 block text-xs text-ink font-medium">路书笔记</label>
          <textarea
            rows={3}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="路线贴士、预约信息、拍照机位..."
            className="w-full resize-none border border-border rounded-lg border-solid bg-surface p-3 text-sm text-ink outline-none transition focus:border-ink placeholder:text-subtle"
          />
        </div>
      </div>
    </SheetModal>
  )
}
