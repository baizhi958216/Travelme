import type { ActivityCategory, ItineraryItemDTO } from '@travelme/shared'
import { X } from 'lucide-react'
import { useState } from 'react'
import { ACTIVITY_META } from '../../lib/constants'

interface ItemModalProps {
  dayIndex: number
  baseCurrency: string
  timezone: string
  editingItem: ItineraryItemDTO | null
  defaultSortOrder: number
  onClose: () => void
  onSave: (payload: Record<string, unknown>, editingId: string | null) => Promise<void>
}

export function ItemModal({
  dayIndex,
  baseCurrency,
  timezone,
  editingItem,
  defaultSortOrder,
  onClose,
  onSave,
}: ItemModalProps) {
  const [title, setTitle] = useState(editingItem?.title || '')
  const [category, setCategory] = useState<ActivityCategory>(editingItem?.category || 'sightseeing')
  const [startTime, setStartTime] = useState(editingItem?.startTime || '10:00')
  const [endTime, setEndTime] = useState(editingItem?.endTime || '')
  const [locationName, setLocationName] = useState(editingItem?.locationName || '')
  const [bookingRef, setBookingRef] = useState(editingItem?.bookingRef || '')
  const [cost, setCost] = useState(editingItem?.costEstimate ? String(editingItem.costEstimate) : '')
  const [notes, setNotes] = useState(editingItem?.notes || '')
  const [submitting, setSubmitting] = useState(false)

  const currency = editingItem?.currency || baseCurrency

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await onSave(
        {
          dayIndex: editingItem ? editingItem.dayIndex : dayIndex,
          sortOrder: editingItem ? editingItem.sortOrder : defaultSortOrder,
          title: title.trim(),
          category,
          startTime,
          endTime,
          timezone,
          locationName: locationName.trim(),
          bookingRef: bookingRef.trim(),
          costEstimate: Number(cost) || 0,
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
    <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-0 sm:items-center sm:p-4">
      <div className="safe-bottom max-h-90dvh w-full overflow-x-hidden overflow-y-auto border border-border rounded-t-3xl bg-surface p-5 shadow-xl sm:max-w-460px sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="m-0 text-base text-ink font-extrabold">
            {editingItem ? '编辑安排' : `Day ${dayIndex + 1} 新安排`}
          </h3>
          <button type="button" onClick={onClose} className="h-8 w-8 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-4 gap-1.5">
            {(Object.entries(ACTIVITY_META) as Array<[ActivityCategory, typeof ACTIVITY_META[ActivityCategory]]>).map(([k, v]) => {
              const Icon = v.icon
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCategory(k)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1 border rounded-xl py-2 text-xs font-bold ${
                    category === k ? 'bg-sage-soft border-sage text-sage-dark' : 'bg-cream/50 border-border text-muted'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {v.label}
                </button>
              )
            })}
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted font-semibold">名称</label>
            <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="例如：清水寺 / 航班 CA927" className="input-soft" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">开始时间</label>
              <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="input-soft" />
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">结束时间</label>
              <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="input-soft" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted font-semibold">地点</label>
            <input value={locationName} onChange={e => setLocationName(e.target.value)} placeholder="地点名称" className="input-soft" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">航班号 / 预订号</label>
              <input value={bookingRef} onChange={e => setBookingRef(e.target.value)} placeholder="选填" className="input-soft" />
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">
                预算 (
                {currency}
                )
              </label>
              <input type="number" min="0" step="0.01" value={cost} onChange={e => setCost(e.target.value)} placeholder="0" className="input-soft" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted font-semibold">备注</label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="选填" className="input-soft resize-none" />
          </div>

          <button type="submit" disabled={submitting} className="mt-1 w-full btn-primary py-3">
            {submitting ? '保存中...' : '保存'}
          </button>
        </form>
      </div>
    </div>
  )
}
