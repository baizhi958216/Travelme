import type { TripDTO } from '@travelme/shared'
import { getCurrencyInfo, getTripDayCount } from '@travelme/shared'
import { ArrowUpRight, Bookmark, Calendar, MapPin } from 'lucide-react'
import { COVER_THEMES, getDestinationPhoto, getTripCountdownText } from '../../lib/constants'

interface TripCardProps {
  trip: TripDTO
  onSelect: (tripId: string) => void
}

function formatShortDate(iso: string): string {
  const parts = iso.split('-')
  if (parts.length !== 3)
    return iso
  return `${Number(parts[1])}月${Number(parts[2])}日`
}

const AVATAR_SWATCHES = ['#18181B', '#3B82F6', '#EA580C', '#10B981']

export function TripCard({ trip, onSelect }: TripCardProps) {
  const days = getTripDayCount(trip.startDate, trip.endDate)
  const theme = COVER_THEMES[trip.coverTheme] ?? COVER_THEMES.sky
  const photoUrl = getDestinationPhoto(trip.destination, trip.id)
  const countdown = getTripCountdownText(trip.startDate, trip.endDate)
  const currency = getCurrencyInfo(trip.baseCurrency)
  const memberCount = trip.memberCount ?? 1
  const visibleAvatars = Math.min(memberCount, 3)

  return (
    <article
      onClick={() => onSelect(trip.id)}
      className="group flex flex-col cursor-pointer d-card p-3 transition-all duration-300 hover:shadow-[0_18px_40px_-14px_rgba(17,17,17,0.12)] hover:-translate-y-1"
    >
      {/* Inner Rounded Photo Frame (Shots 1 & 6 signature) */}
      <div
        className="relative h-48 overflow-hidden rounded-[18px] bg-cover bg-center"
        style={{ background: theme.gradient }}
      >
        <img
          src={photoUrl}
          alt={trip.destination}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-106"
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(17,17,17,0.18) 0%, rgba(17,17,17,0) 40%, rgba(17,17,17,0.45) 100%)',
          }}
        />

        {/* Top Left Bookmark & Top Right Status Pill */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
          <span className="h-8 w-8 flex items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md">
            <Bookmark className="h-3.5 w-3.5" />
          </span>

          <span
            className={`rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums backdrop-blur-md ${
              countdown.tone === 'upcoming'
                ? 'bg-white/95 text-ink'
                : countdown.tone === 'ongoing'
                  ? 'bg-obsidian text-white'
                  : 'bg-black/45 text-white/90'
            }`}
          >
            {countdown.text}
          </span>
        </div>

        {/* Subtle Bottom Destination Tag */}
        <div className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-[11px] text-white font-medium backdrop-blur-md">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="max-w-160px truncate">{trip.destination}</span>
        </div>
      </div>

      {/* Crisp White Body Info */}
      <div className="flex flex-1 flex-col justify-between px-1.5 pb-1 pt-3.5">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted tabular-nums">
            <Calendar className="h-3 w-3 text-subtle" />
            <span>
              {formatShortDate(trip.startDate)}
              {' – '}
              {formatShortDate(trip.endDate)}
            </span>
            <span>·</span>
            <span>
              {days}
              天
            </span>
            <span>·</span>
            <span>{currency.code}</span>
          </div>

          <h3 className="m-0 mt-1.5 truncate text-[17px] text-ink font-bold leading-snug tracking-tight">
            {trip.title}
          </h3>
        </div>

        {/* Bottom Row: Overlapping Member Avatars + Circular Black Action Arrow */}
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center -space-x-2">
              {Array.from({ length: visibleAvatars }, (_, i) => (
                <span
                  key={i}
                  style={{ backgroundColor: AVATAR_SWATCHES[i % AVATAR_SWATCHES.length] }}
                  className="h-7 w-7 flex items-center justify-center rounded-full text-[10px] text-white font-semibold ring-2 ring-surface"
                >
                  {i === 0 ? trip.destination.slice(0, 1) : '伴'}
                </span>
              ))}
            </div>
            <span className="text-xs text-muted font-medium tabular-nums">
              {memberCount > 3 ? `+${memberCount - 3} 位伙伴` : `${memberCount} 人同行`}
            </span>
          </div>

          <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-soft text-ink transition-all duration-200 group-hover:bg-obsidian group-hover:text-white">
            <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </article>
  )
}
