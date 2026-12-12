import type { TripDTO } from '@travelme/shared'
import { getCurrencyInfo, getTripDayCount } from '@travelme/shared'
import { ArrowUpRight, Calendar, MapPin, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDestinationPhoto } from '../../hooks/useDestinationPhoto'
import { COVER_THEMES, getTripCountdownText } from '../../lib/constants'

interface TripCardProps {
  trip: TripDTO
  onSelect: (tripId: string) => void
  variant?: 'featured' | 'standard'
}

function formatShortDate(iso: string): string {
  const parts = iso.split('-')
  if (parts.length !== 3)
    return iso
  return `${Number(parts[1])}月${Number(parts[2])}日`
}

export function TripCard({ trip, onSelect, variant = 'standard' }: TripCardProps) {
  const days = getTripDayCount(trip.startDate, trip.endDate)
  const theme = COVER_THEMES[trip.coverTheme] ?? COVER_THEMES.sky
  const photoUrl = useDestinationPhoto(trip.destination, trip.coverUrl)
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [photoUrl])

  const countdown = getTripCountdownText(trip.startDate, trip.endDate)
  const currency = getCurrencyInfo(trip.baseCurrency)
  const memberCount = trip.memberCount ?? 1
  const memberPreviews = (trip.memberPreviews ?? []).slice(0, 3)
  const currencyLabel = currency.code

  const countdownBadgeClass = countdown.tone === 'upcoming'
    ? 'bg-white/95 text-ink shadow-[0_4px_14px_rgba(17,17,17,0.14)]'
    : countdown.tone === 'ongoing'
      ? 'bg-obsidian/92 text-white shadow-[0_4px_14px_rgba(17,17,17,0.22)]'
      : 'bg-black/45 text-white/90'

  if (variant === 'featured') {
    return (
      <article
        onClick={() => onSelect(trip.id)}
        className="group cursor-pointer overflow-hidden rounded-[26px] bg-surface p-2.5 shadow-[0_12px_36px_-14px_rgba(17,17,17,0.1)] transition-all duration-300 hover:shadow-[0_22px_48px_-16px_rgba(17,17,17,0.16)] hover:-translate-y-0.5"
      >
        {/* Immersive Hero Cover */}
        <div
          className="relative h-66 overflow-hidden rounded-[20px] bg-cover bg-center sm:h-78"
          style={{ background: theme.gradient }}
        >
          {photoUrl && !imgFailed && (
            <img
              src={photoUrl}
              alt={trip.destination}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(180deg, rgba(17,17,17,0.16) 0%, rgba(17,17,17,0.04) 42%, rgba(17,17,17,0.74) 100%)',
            }}
          />

          {/* Top Bar: Scope Label + Countdown Pill */}
          <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between gap-2">
            <span className="rounded-full bg-black/32 px-3 py-1 text-[11px] text-white/95 font-medium tracking-wide backdrop-blur-md">
              {trip.scope === 'international' ? '出境行程' : '国内行程'}
            </span>
            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums backdrop-blur-md ${countdownBadgeClass}`}>
              {countdown.text}
            </span>
          </div>

          {/* Bottom Editorial Overlay Title */}
          <div className="absolute bottom-4 left-4 right-4 text-white sm:bottom-5 sm:left-5 sm:right-5">
            <div className="flex items-center gap-1.5 text-xs text-white/85 font-medium">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{trip.destination}</span>
            </div>
            <h2 className="m-0 mt-1 truncate text-2xl font-bold leading-tight tracking-tight sm:text-[28px]">
              {trip.title}
            </h2>
          </div>
        </div>

        {/* Crisp Editorial Metadata Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-2.5 pb-1.5 pt-3.5 sm:px-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1.5 text-xs text-ink font-medium tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-muted" />
              <span>
                {formatShortDate(trip.startDate)}
                {' – '}
                {formatShortDate(trip.endDate)}
              </span>
              <span className="text-subtle">·</span>
              <span>
                {days}
                天
              </span>
            </span>

            <span className="inline-flex items-center rounded-full bg-canvas px-3 py-1.5 text-xs text-muted font-semibold tabular-nums">
              {currencyLabel}
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1.5 text-xs text-muted font-medium tabular-nums">
              <Users className="h-3.5 w-3.5 text-subtle" />
              <span>
                {memberCount}
                {' 人同行'}
              </span>
            </span>
          </div>

          <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-obsidian py-1.5 pl-3.5 pr-2 text-xs text-white font-semibold transition-all duration-200 group-hover:bg-[#272B33]">
            <span>进入行程</span>
            <span className="h-6 w-6 flex items-center justify-center rounded-full bg-white/15">
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </span>
        </div>
      </article>
    )
  }

  return (
    <article
      onClick={() => onSelect(trip.id)}
      className="group flex flex-col cursor-pointer rounded-[24px] bg-surface p-2.5 shadow-[0_4px_20px_-6px_rgba(17,17,17,0.06)] transition-all duration-300 hover:shadow-[0_18px_40px_-14px_rgba(17,17,17,0.13)] hover:-translate-y-1"
    >
      {/* Clean Photo Frame */}
      <div
        className="relative aspect-[16/10] overflow-hidden rounded-[18px] bg-cover bg-center"
        style={{ background: theme.gradient }}
      >
        {photoUrl && !imgFailed && (
          <img
            src={photoUrl}
            alt={trip.destination}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-106"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(17,17,17,0.08) 0%, rgba(17,17,17,0) 45%, rgba(17,17,17,0.58) 100%)',
          }}
        />

        {/* Single Unified Status Pill */}
        <div className="absolute right-3 top-3">
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums backdrop-blur-md ${countdownBadgeClass}`}>
            {countdown.text}
          </span>
        </div>

        {/* Clean Destination Line on Scrim */}
        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center gap-1 text-xs text-white/92 font-medium">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{trip.destination}</span>
        </div>
      </div>

      {/* Editorial White Body */}
      <div className="flex flex-1 flex-col justify-between px-2 pb-1.5 pt-3.5">
        <div>
          <h3 className="m-0 truncate text-[17px] text-ink font-bold leading-snug tracking-tight">
            {trip.title}
          </h3>

          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted tabular-nums">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-subtle" />
            <span>
              {formatShortDate(trip.startDate)}
              {' – '}
              {formatShortDate(trip.endDate)}
            </span>
            <span className="text-subtle">·</span>
            <span>
              {days}
              天
            </span>
            <span className="text-subtle">·</span>
            <span>{currency.code}</span>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between border-t border-border/60 pt-3">
          <div className="flex items-center gap-2">
            {memberPreviews.length > 0 && (
              <div className="flex items-center -space-x-1.5">
                {memberPreviews.map(m => (
                  <span
                    key={m.id}
                    title={m.name}
                    style={{ backgroundColor: m.avatarColor || '#181B20' }}
                    className="h-6 w-6 flex items-center justify-center rounded-full text-[10px] text-white font-semibold ring-2 ring-surface"
                  >
                    {m.name.slice(0, 1).toUpperCase()}
                  </span>
                ))}
              </div>
            )}
            <span className="text-xs text-muted font-medium tabular-nums">
              {memberCount > 3 ? `+${memberCount - 3} 位伙伴` : `${memberCount} 人同行`}
            </span>
          </div>

          <span className="h-8.5 w-8.5 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink transition-all duration-200 group-hover:bg-obsidian group-hover:text-white">
            <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </article>
  )
}
