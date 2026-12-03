import type { TripDTO, TripScope, UserPublic } from '@travelme/shared'
import { LogOut, Plus, Ticket } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { MascotPlane } from '../ui/CartoonArt'
import { CreateTripModal } from './CreateTripModal'
import { JoinTripModal } from './JoinTripModal'
import { TripCard } from './TripCard'

interface TripListViewProps {
  user: UserPublic
  onSelectTrip: (tripId: string) => void
  onLogout: () => void
  initialJoinCode?: string
}

export function TripListView({ user, onSelectTrip, onLogout, initialJoinCode }: TripListViewProps) {
  const [trips, setTrips] = useState<TripDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [filter, setFilter] = useState<'all' | TripScope>('all')
  const [showCreate, setShowCreate] = useState(false)
  const [showJoin, setShowJoin] = useState(Boolean(initialJoinCode))

  useEffect(() => {
    let active = true
    setLoading(true)
    api.listTrips()
      .then((res) => {
        if (!active)
          return
        setTrips(res.trips)
        setOffline(Boolean(res.offline))
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (active)
          setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const filteredTrips = trips.filter(t => filter === 'all' || t.scope === filter)

  return (
    <div className="safe-top safe-bottom mx-auto max-w-920px min-h-100dvh px-4 pb-12">
      <header className="flex items-center justify-between py-4">
        <div className="flex items-center gap-2.5">
          <MascotPlane className="h-10 w-10" />
          <div>
            <h1 className="m-0 text-lg text-ink font-extrabold leading-tight">TravelMe</h1>
            {offline && <p className="m-0 text-[11px] text-muted">离线模式</p>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowJoin(true)} className="btn-secondary text-xs !px-3 !py-2">
            <Ticket className="h-3.5 w-3.5" />
            邀请码
          </button>
          <div
            title={user.name}
            style={{ backgroundColor: user.avatarColor }}
            className="h-9 w-9 flex items-center justify-center rounded-full text-xs text-white font-bold shadow-sm"
          >
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <button type="button" onClick={onLogout} title="退出登录" className="h-9 w-9 flex cursor-pointer items-center justify-center border border-border rounded-full bg-cream text-muted hover:text-ink">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex border border-border rounded-full bg-cream p-1">
          {([
            ['all', '全部'],
            ['domestic', '国内'],
            ['international', '跨国'],
          ] as const).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`cursor-pointer border-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === val ? 'bg-white text-ink shadow-sm' : 'bg-transparent text-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button type="button" onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          新建行程
        </button>
      </div>

      {loading
        ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[1, 2].map(n => (
                <div key={n} className="h-52 animate-pulse card-soft bg-cream/60" />
              ))}
            </div>
          )
        : filteredTrips.length === 0
          ? (
              <div className="flex flex-col items-center card-soft p-10 text-center">
                <MascotPlane className="mb-3 h-18 w-18 opacity-90" />
                <h3 className="m-0 mb-5 text-base text-ink font-bold">暂无行程</h3>
                <div className="flex gap-2.5">
                  <button type="button" onClick={() => setShowCreate(true)} className="btn-primary">
                    <Plus className="h-4 w-4" />
                    新建行程
                  </button>
                  <button type="button" onClick={() => setShowJoin(true)} className="btn-secondary">
                    加入行程
                  </button>
                </div>
              </div>
            )
          : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredTrips.map(trip => (
                  <TripCard key={trip.id} trip={trip} onSelect={onSelectTrip} />
                ))}
              </div>
            )}

      {showCreate && (
        <CreateTripModal
          onClose={() => setShowCreate(false)}
          onCreated={(tripId) => {
            setShowCreate(false)
            onSelectTrip(tripId)
          }}
        />
      )}

      {showJoin && (
        <JoinTripModal
          initialCode={initialJoinCode}
          onClose={() => setShowJoin(false)}
          onJoined={(tripId) => {
            setShowJoin(false)
            onSelectTrip(tripId)
          }}
        />
      )}
    </div>
  )
}
