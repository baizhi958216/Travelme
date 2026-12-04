import type { ItineraryItemDTO, TripDetailDTO } from '@travelme/shared'
import { buildMapUrl, getCurrencyInfo, getDateForDayIndex, getTripDayCount } from '@travelme/shared'
import { ArrowDown, ArrowUp, Clock, Edit3, ExternalLink, Map as MapIcon, MapPin, Plus, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { ACTIVITY_META } from '../../lib/constants'

interface ItineraryTabProps {
  trip: TripDetailDTO
  selectedDay: number
  onSelectDay: (day: number) => void
  onAdd: () => void
  onEdit: (item: ItineraryItemDTO) => void
  onDelete: (itemId: string) => void
  onMove: (index: number, delta: -1 | 1, dayItems: ItineraryItemDTO[]) => void
}

export function ItineraryTab({
  trip,
  selectedDay,
  onSelectDay,
  onAdd,
  onEdit,
  onDelete,
  onMove,
}: ItineraryTabProps) {
  const dayCount = useMemo(
    () => getTripDayCount(trip.startDate, trip.endDate),
    [trip.startDate, trip.endDate],
  )

  const dayItems = useMemo(() => {
    return trip.items
      .filter(i => i.dayIndex === selectedDay)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime))
  }, [trip.items, selectedDay])

  return (
    <div>
      <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-2">
        {Array.from({ length: dayCount }, (_, idx) => {
          const dateStr = getDateForDayIndex(trip.startDate, idx)
          const count = trip.items.filter(i => i.dayIndex === idx).length
          const active = selectedDay === idx
          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDay(idx)}
              className={`shrink-0 cursor-pointer border-[1.5px] rounded-2xl px-3.5 py-2 text-left transition ${
                active
                  ? 'bg-sage text-white border-sage shadow-[0_4px_12px_rgba(127,182,158,0.3)]'
                  : 'bg-surface text-ink border-border hover:border-sage/60'
              }`}
            >
              <div className="text-xs font-extrabold">
                Day
                {' '}
                {idx + 1}
              </div>
              <div className={`mt-0.5 text-[10px] ${active ? 'text-white/85' : 'text-muted'}`}>
                {dateStr.slice(5)}
                {' · '}
                {count}
                项
              </div>
            </button>
          )
        })}
      </div>

      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs text-muted font-bold">
          Day
          {' '}
          {selectedDay + 1}
          {' · '}
          {getDateForDayIndex(trip.startDate, selectedDay)}
        </div>
        <button type="button" onClick={onAdd} className="btn-primary text-xs !px-3.5 !py-2">
          <Plus className="h-3.5 w-3.5" />
          添加安排
        </button>
      </div>

      {dayItems.length === 0
        ? (
            <div className="flex flex-col items-center card-soft p-8 text-center">
              <div className="mb-3 h-11 w-11 flex items-center justify-center rounded-2xl bg-sage-soft text-sage-dark">
                <MapIcon className="h-5 w-5" />
              </div>
              <div className="mb-4 text-sm text-ink font-bold">暂无安排</div>
              <button type="button" onClick={onAdd} className="btn-primary text-xs">
                <Plus className="h-3.5 w-3.5" />
                添加安排
              </button>
            </div>
          )
        : (
            <div className="flex flex-col gap-3">
              {dayItems.map((item, idx) => {
                const meta = ACTIVITY_META[item.category] ?? ACTIVITY_META.other
                const CategoryIcon = meta.icon
                const mapUrl = item.locationName
                  ? buildMapUrl({ scope: trip.scope, locationName: item.locationName, lat: item.lat, lng: item.lng })
                  : ''
                return (
                  <div key={item.id} className="flex items-start gap-3 card-soft p-4">
                    <div
                      style={{ backgroundColor: meta.bg, color: meta.color }}
                      className="h-11 w-11 flex shrink-0 items-center justify-center rounded-2xl"
                    >
                      <CategoryIcon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {item.startTime && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[11px] text-ink font-bold">
                                <Clock className="h-3 w-3 text-sage-dark" />
                                {item.startTime}
                                {item.endTime ? ` - ${item.endTime}` : ''}
                              </span>
                            )}
                            <span style={{ backgroundColor: meta.bg, color: meta.color }} className="rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {meta.label}
                            </span>
                          </div>
                          <h3 className="m-0 mt-1.5 text-sm text-ink font-extrabold">{item.title}</h3>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button type="button" disabled={idx === 0} onClick={() => onMove(idx, -1, dayItems)} className="h-7 w-7 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted disabled:opacity-30">
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" disabled={idx === dayItems.length - 1} onClick={() => onMove(idx, 1, dayItems)} className="h-7 w-7 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted disabled:opacity-30">
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => onEdit(item)} className="h-7 w-7 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted hover:text-ink">
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => onDelete(item.id)} className="h-7 w-7 flex cursor-pointer items-center justify-center border-0 rounded-full bg-sakura-soft text-sakura-dark">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.locationName && (
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-apricot-dark" />
                            {item.locationName}
                          </span>
                          {mapUrl && (
                            <a
                              href={mapUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-sky-dark font-bold no-underline hover:underline"
                            >
                              {trip.scope === 'domestic' ? '高德地图' : 'Google Maps'}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}

                      {(item.bookingRef || item.costEstimate > 0) && (
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                          {item.bookingRef && (
                            <span className="rounded-lg bg-lavender-soft px-2 py-0.5 text-lavender-dark font-semibold font-mono">
                              预订号:
                              {' '}
                              {item.bookingRef}
                            </span>
                          )}
                          {item.costEstimate > 0 && (
                            <span className="rounded-lg bg-apricot-soft px-2 py-0.5 text-apricot-dark font-semibold">
                              {getCurrencyInfo(item.currency).symbol}
                              {item.costEstimate}
                              {' '}
                              {item.currency}
                            </span>
                          )}
                        </div>
                      )}

                      {item.notes && (
                        <p className="mb-0 mt-2 rounded-xl bg-cream/60 px-3 py-2 text-xs text-muted leading-relaxed">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
    </div>
  )
}
