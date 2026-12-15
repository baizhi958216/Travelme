import type { TripDTO } from '@travelme/shared'
import { getCurrencyInfo, getTripDayCount } from '@travelme/shared'
import { ArrowUpRight, Calendar, MapPin, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDestinationPhoto } from '../../hooks/useDestinationPhoto'
import { COVER_THEMES, getTripCountdownText } from '../../lib/constants'
import { UserAvatar } from '../ui/UserAvatar'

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
  const hasPhoto = Boolean(photoUrl && !imgFailed)

  const countdownBadgeClass = countdown.tone === 'upcoming'
    ? 'bg-white/90 text-ink shadow-sm'
    : countdown.tone === 'ongoing'
      ? 'bg-skyaccent text-white shadow-sm'
      : 'bg-black/45 text-white/95'

  if (variant === 'featured') {
    return (
      <article
        onClick={() => onSelect(trip.id)}
        className="group cursor-pointer overflow-hidden border border-black/[0.04] rounded-[28px] bg-surface p-3 shadow-[0_12px_36px_-14px_rgba(20,21,24,0.1)] transition-all duration-300 hover:shadow-[0_18px_44px_-16px_rgba(20,21,24,0.16)] hover:-translate-y-0.5"
      >
        {/* Framed Editorial Cover */}
        <div
          className="relative h-60 overflow-hidden rounded-[22px] bg-cover bg-center sm:h-72"
          style={{ background: theme.gradient }}
        >
          {hasPhoto
            ? (
                <img
                  src={photoUrl}
                  alt={trip.destination}
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-104"
                />
              )
            : (
                <div className="pointer-events-none absolute inset-0 flex select-none items-center justify-end overflow-hidden pr-8">
                  <span className="text-[110px] text-white/[0.08] font-bold tracking-widest font-mono">
                    {trip.countryCode || 'TR'}
                  </span>
                </div>
              )}
          <div
            className="absolute inset-0"
            style={{
              background: hasPhoto
                ? 'linear-gradient(180deg, rgba(20,21,24,0.16) 0%, rgba(20,21,24,0.04) 44%, rgba(20,21,24,0.72) 100%)'
                : 'linear-gradient(180deg, rgba(20,21,24,0.04) 0%, rgba(20,21,24,0.28) 100%)',
            }}
          />

          <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-2">
            <span className="border border-white/15 rounded-full bg-black/32 px-3 py-1 text-[11px] text-white/95 font-medium backdrop-blur-md">
              {trip.scope === 'international' ? '出境旅行' : '国内旅行'}
            </span>
            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums backdrop-blur-md ${countdownBadgeClass}`}>
              {countdown.text}
            </span>
          </div>

          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 text-white sm:bottom-5 sm:left-5 sm:right-5">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-black/28 px-2.5 py-0.5 text-xs text-white/92 font-medium backdrop-blur-md">
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">{trip.destination}</span>
              </div>
              <h2 className="m-0 mt-2 truncate text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-[28px]">
                {trip.title}
              </h2>
            </div>

            <span className="h-10 w-10 flex shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-md transition-transform duration-200 group-hover:scale-106">
              <ArrowUpRight className="h-4.5 w-4.5" />
            </span>
          </div>
        </div>

        {/* Airy Metadata Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-2.5 pb-1.5 pt-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1 text-ink font-medium">
              <Calendar className="h-3.5 w-3.5 text-muted" />
              {formatShortDate(trip.startDate)}
              {' – '}
              {formatShortDate(trip.endDate)}
            </span>
            <span className="rounded-full bg-soft px-3 py-1 text-ink font-medium">
              {days}
              天
            </span>
            <span className="rounded-full bg-soft px-3 py-1 text-muted font-medium">
              {currency.code}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {memberPreviews.length > 0 && (
              <div className="flex items-center -space-x-2">
                {memberPreviews.map(m => (
                  <UserAvatar
                    key={m.id}
                    name={m.name}
                    avatarColor={m.avatarColor}
                    avatarUrl={m.avatarUrl}
                    className="h-6.5 w-6.5 text-[10px] ring-2 ring-surface"
                  />
                ))}
              </div>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-muted font-medium tabular-nums">
              <Users className="h-3.5 w-3.5 text-subtle" />
              {memberCount}
              {' 人同行'}
            </span>
          </div>
        </div>
      </article>
    )
  }

  return (
    <article
      onClick={() => onSelect(trip.id)}
      className="group flex flex-col cursor-pointer overflow-hidden border border-black/[0.04] rounded-[26px] bg-surface p-2.5 shadow-[0_10px_30px_-14px_rgba(20,21,24,0.09)] transition-all duration-300 hover:shadow-[0_16px_38px_-14px_rgba(20,21,24,0.15)] hover:-translate-y-0.5"
    >
      {/* Inset Rounded Cover Frame (Tripzo & Roamify inspired) */}
      <div
        className="relative aspect-[16/10] overflow-hidden rounded-[20px] bg-cover bg-center"
        style={{ background: theme.gradient }}
      >
        {hasPhoto
          ? (
              <img
                src={photoUrl}
                alt={trip.destination}
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-105"
              />
            )
          : (
              <div className="pointer-events-none absolute inset-0 flex select-none items-end justify-end overflow-hidden p-3">
                <span className="text-6xl text-white/[0.09] font-bold leading-none tracking-widest font-mono">
                  {trip.countryCode || 'TR'}
                </span>
              </div>
            )}
        <div
          className="absolute inset-0"
          style={{
            background: hasPhoto
              ? 'linear-gradient(180deg, rgba(20,21,24,0.14) 0%, rgba(20,21,24,0) 45%, rgba(20,21,24,0.56) 100%)'
              : 'linear-gradient(180deg, rgba(20,21,24,0.02) 0%, rgba(20,21,24,0.26) 100%)',
          }}
        />

        {/* Top Badges */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/32 px-2.5 py-1 text-[11px] text-white/95 font-medium backdrop-blur-md">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="max-w-120px truncate">{trip.destination}</span>
          </span>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums backdrop-blur-md ${countdownBadgeClass}`}>
            {countdown.text}
          </span>
        </div>
      </div>

      {/* Editorial Body */}
      <div className="flex flex-1 flex-col justify-between px-2 pb-1.5 pt-3.5">
        <div>
          <h3 className="m-0 truncate text-[19px] text-ink font-semibold leading-snug tracking-[-0.015em]">
            {trip.title}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2.5 py-1 text-ink font-medium">
              <Calendar className="h-3 w-3 shrink-0 text-muted" />
              {formatShortDate(trip.startDate)}
              {' – '}
              {formatShortDate(trip.endDate)}
            </span>
            <span className="rounded-full bg-soft px-2.5 py-1 text-muted font-medium">
              {days}
              天 ·
              {' '}
              {currency.code}
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            {memberPreviews.length > 0 && (
              <div className="flex items-center -space-x-1.5">
                {memberPreviews.map(m => (
                  <UserAvatar
                    key={m.id}
                    name={m.name}
                    avatarColor={m.avatarColor}
                    avatarUrl={m.avatarUrl}
                    className="h-6 w-6 text-[10px] ring-2 ring-surface"
                  />
                ))}
              </div>
            )}
            <span className="text-xs text-muted font-medium tabular-nums">
              {memberCount > 3 ? `+${memberCount - 3} 位伙伴` : `${memberCount} 人同行`}
            </span>
          </div>

          <span className="h-8 w-8 flex items-center justify-center rounded-full bg-soft text-ink transition-all duration-200 group-hover:bg-obsidian group-hover:text-white">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </article>
  )
}
