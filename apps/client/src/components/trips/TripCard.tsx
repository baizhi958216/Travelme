import type { TripDTO } from '@travelme/shared'
import { getTripDayCount } from '@travelme/shared'
import { Calendar, Globe, MapPin, Users } from 'lucide-react'
import { TripCoverIllustration } from '../ui/CartoonArt'

interface TripCardProps {
  trip: TripDTO
  onSelect: (tripId: string) => void
}

export function TripCard({ trip, onSelect }: TripCardProps) {
  const days = getTripDayCount(trip.startDate, trip.endDate)

  return (
    <div
      onClick={() => onSelect(trip.id)}
      className="cursor-pointer overflow-hidden card-soft transition hover:shadow-[0_10px_28px_rgba(92,82,68,0.1)] hover:-translate-y-0.5"
    >
      <div className="relative h-28 overflow-hidden">
        <TripCoverIllustration theme={trip.coverTheme} scope={trip.scope} />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] text-ink font-bold shadow-sm">
            {trip.scope === 'international'
              ? <Globe className="h-3 w-3 text-sky-dark" />
              : <MapPin className="h-3 w-3 text-sage-dark" />}
            {trip.scope === 'international' ? '跨国' : '国内'}
          </span>
          <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] text-muted font-bold shadow-sm">
            {days}
            {' '}
            天
          </span>
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] text-ink font-bold shadow-sm">
          <Users className="h-3 w-3 text-apricot-dark" />
          {trip.memberCount ?? 1}
          {' '}
          人
        </div>
      </div>

      <div className="p-4">
        <h2 className="m-0 truncate text-base text-ink font-extrabold">{trip.title}</h2>
        <div className="mt-2 flex items-center justify-between text-xs text-muted">
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-sage-dark" />
            {trip.destination}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-sky-dark" />
            {trip.startDate}
            {' ~ '}
            {trip.endDate.slice(5)}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5 text-[11px] text-muted">
          <span>
            {trip.baseCurrency}
            {' · '}
            {trip.timezone}
          </span>
          <span className="text-sage-dark font-semibold font-mono">
            #
            {trip.inviteCode}
          </span>
        </div>
      </div>
    </div>
  )
}
