import type { TripDTO, TripScope, UserPublic } from '@travelme/shared'
import { DESTINATION_PRESETS } from '@travelme/shared'
import { Compass, Globe2, Home, KeyRound, LogOut, MapPin, Plus, Search, WifiOff } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../lib/api'
import { getDestinationPhoto } from '../../lib/constants'
import { CreateTripModal } from './CreateTripModal'
import { JoinTripModal } from './JoinTripModal'
import { TripCard } from './TripCard'

interface TripListViewProps {
  user: UserPublic
  onSelectTrip: (tripId: string) => void
  onLogout: () => void
  initialJoinCode?: string
}

const FILTER_TABS: Array<{ key: 'all' | TripScope, label: string }> = [
  { key: 'all', label: '全部行程' },
  { key: 'domestic', label: '国内游' },
  { key: 'international', label: '出境游' },
]

export function TripListView({ user, onSelectTrip, onLogout, initialJoinCode }: TripListViewProps) {
  const [trips, setTrips] = useState<TripDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [filter, setFilter] = useState<'all' | TripScope>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [presetToCreate, setPresetToCreate] = useState<string | undefined>(undefined)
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

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return trips.filter((t) => {
      if (filter !== 'all' && t.scope !== filter)
        return false
      if (!q)
        return true
      return t.title.toLowerCase().includes(q) || t.destination.toLowerCase().includes(q)
    })
  }, [trips, filter, searchQuery])

  function openCreateWithPreset(presetName?: string) {
    setPresetToCreate(presetName)
    setShowCreate(true)
  }

  return (
    <div className="min-h-100dvh flex bg-canvas pb-24 lg:p-4 lg:pb-4">
      {/* Desktop Slim Dark Obsidian Sidebar Rail (Shot 2 signature) */}
      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-18 shrink-0 flex-col items-center justify-between rounded-[24px] bg-obsidian py-6 text-white lg:flex">
        <div className="flex flex-col items-center gap-6">
          <div className="h-10 w-10 flex items-center justify-center rounded-full bg-white text-ink">
            <Compass className="h-5 w-5" />
          </div>

          <nav className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => setFilter('all')}
              title="全部行程"
              className={`h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full transition-all ${
                filter === 'all'
                  ? 'bg-white text-ink'
                  : 'bg-transparent text-white/55 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Home className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setFilter('domestic')}
              title="国内游"
              className={`h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full transition-all ${
                filter === 'domestic'
                  ? 'bg-white text-ink'
                  : 'bg-transparent text-white/55 hover:bg-white/10 hover:text-white'
              }`}
            >
              <MapPin className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setFilter('international')}
              title="出境游"
              className={`h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full transition-all ${
                filter === 'international'
                  ? 'bg-white text-ink'
                  : 'bg-transparent text-white/55 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Globe2 className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowJoin(true)}
              title="输入邀请码"
              className="h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-white/55 transition-all hover:bg-white/10 hover:text-white"
            >
              <KeyRound className="h-5 w-5" />
            </button>
          </nav>
        </div>

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => openCreateWithPreset(undefined)}
            title="规划新行程"
            className="h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full bg-white/14 text-white transition hover:bg-white hover:text-ink"
          >
            <Plus className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            title={`退出登录 (${user.name})`}
            className="h-10 w-10 flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-white/50 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>

          <div
            title={user.name}
            style={{ backgroundColor: user.avatarColor || '#3B82F6' }}
            className="h-9 w-9 flex items-center justify-center rounded-full text-xs text-white font-bold ring-2 ring-white/25"
          >
            {user.name.slice(0, 1).toUpperCase()}
          </div>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="min-w-0 flex flex-1 flex-col lg:pl-6">
        {/* Mobile Top Bar */}
        <header className="safe-top flex items-center justify-between px-4 pb-2 pt-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <div
              style={{ backgroundColor: user.avatarColor || '#141416' }}
              className="h-9 w-9 flex items-center justify-center rounded-full text-xs text-white font-bold"
            >
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <span className="text-lg text-ink font-bold tracking-tight">
              Travel
              <span className="font-serif-italic font-normal">me</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="退出登录"
            className="h-9 w-9 d-icon-btn"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        <main className="mx-auto max-w-1160px w-full flex-1 px-4 pt-4 sm:px-6 lg:pt-5">
          {/* Two-Tone Editorial Header + Search Pill (Shots 3 & 6) */}
          <section className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted font-medium">
                  你好，
                  {user.name}
                </span>
                {offline && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted font-medium">
                    <WifiOff className="h-3 w-3" />
                    离线模式
                  </span>
                )}
              </div>
              <h1 className="m-0 mt-1 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                <span className="text-ink">下一站，</span>
                <span className="text-subtle font-medium">想去哪儿？</span>
              </h1>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 md:w-68">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 text-subtle -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="搜索目的地或行程..."
                  className="h-11 w-full border-0 rounded-full bg-surface pl-10.5 pr-4 text-sm text-ink shadow-[0_2px_12px_rgba(17,17,17,0.05)] outline-none transition placeholder:text-subtle focus:ring-2 focus:ring-ink/15"
                />
              </div>

              <button
                type="button"
                onClick={() => openCreateWithPreset(undefined)}
                className="hidden h-11 d-btn-black shrink-0 px-5 sm:inline-flex"
              >
                <Plus className="h-4 w-4" />
                <span>规划新行程</span>
              </button>
            </div>
          </section>

          {/* Horizontal Destination Inspiration Story Strip (Shot 1 signature!) */}
          <section className="mb-7">
            <div className="no-scrollbar flex items-start gap-3.5 overflow-x-auto pb-1">
              {/* Dashed Circular Invite Button (Exact Shot 1!) */}
              <button
                type="button"
                onClick={() => setShowJoin(true)}
                className="group flex shrink-0 flex-col cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0"
              >
                <span className="h-21 w-16 flex flex-col items-center justify-center gap-1 border-1.5 border-subtle/70 rounded-full border-dashed bg-surface text-ink transition group-hover:border-ink group-hover:bg-soft">
                  <Plus className="h-4.5 w-4.5" />
                  <span className="text-[10px] font-semibold">邀请码</span>
                </span>
                <span className="text-[11px] text-muted font-medium">加入行程</span>
              </button>

              {/* Photographic Oval Destination Quick-Launchers */}
              {DESTINATION_PRESETS.slice(0, 8).map((preset) => {
                const photo = getDestinationPhoto(preset.name)
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => openCreateWithPreset(preset.name)}
                    className="group flex shrink-0 flex-col cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0"
                  >
                    <div className="relative h-21 w-16 overflow-hidden rounded-full bg-soft ring-2 ring-surface transition-transform duration-200 group-hover:scale-105">
                      <img
                        src={photo}
                        alt={preset.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/10 transition group-hover:bg-black/0" />
                    </div>
                    <span className="max-w-16 truncate text-[11px] text-ink font-medium">{preset.name}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Clean Borderless Monochrome Filter Pills (Shots 4 & 6) */}
          <section className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`px-4.5 py-2 text-xs font-semibold sm:text-sm ${
                      active ? 'd-pill-active' : 'd-pill-inactive'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <span className="text-xs text-muted font-medium tabular-nums">
              {filteredTrips.length}
              {' 个行程'}
            </span>
          </section>

          {/* Trip Cards Grid */}
          {loading
            ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3].map(n => (
                    <div key={n} className="d-card p-3">
                      <div className="h-48 animate-pulse rounded-[18px] bg-soft" />
                      <div className="mt-3.5 px-1.5 pb-1 space-y-2.5">
                        <div className="h-3 w-1/2 animate-pulse rounded-full bg-soft" />
                        <div className="h-4 w-3/4 animate-pulse rounded-full bg-soft" />
                      </div>
                    </div>
                  ))}
                </div>
              )
            : filteredTrips.length === 0
              ? (
                  <div className="flex flex-col gap-5">
                    <div className="flex flex-col items-start justify-between gap-4 d-card p-6 sm:flex-row sm:items-center">
                      <div>
                        <h2 className="m-0 text-xl font-bold tracking-tight">
                          <span className="text-ink">{searchQuery ? '没有找到匹配的行程' : '开启你的'}</span>
                          {!searchQuery && <span className="ml-1 text-subtle font-medium">第一段旅程</span>}
                        </h2>
                        <p className="mb-0 mt-1 text-sm text-muted">
                          挑选下方热门灵感一键建立路书，或输入朋友的邀请码立即加入协作。
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => openCreateWithPreset(undefined)}
                          className="h-10.5 d-btn-black px-5 text-xs sm:text-sm"
                        >
                          <Plus className="h-4 w-4" />
                          <span>新建行程</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowJoin(true)}
                          className="h-10.5 d-btn-white px-4.5 text-xs sm:text-sm"
                        >
                          <KeyRound className="h-4 w-4" />
                          <span>输入邀请码</span>
                        </button>
                      </div>
                    </div>

                    {/* Trending Inspiration Photo Cards (Exact Shot 3 "Trending with crews"!) */}
                    {!searchQuery && (
                      <div>
                        <div className="mb-3 text-xs text-muted font-semibold">热门结伴灵感</div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          {DESTINATION_PRESETS.slice(0, 3).map((preset) => {
                            const photo = getDestinationPhoto(preset.name)
                            return (
                              <button
                                key={preset.name}
                                type="button"
                                onClick={() => openCreateWithPreset(preset.name)}
                                className="group relative h-52 cursor-pointer overflow-hidden border-0 rounded-[22px] bg-soft p-0 text-left shadow-[0_6px_20px_rgba(17,17,17,0.06)] transition-transform duration-300 hover:-translate-y-1"
                              >
                                <img
                                  src={photo}
                                  alt={preset.name}
                                  loading="lazy"
                                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-106"
                                />
                                <div
                                  className="absolute inset-0"
                                  style={{
                                    background: 'linear-gradient(180deg, rgba(17,17,17,0.05) 35%, rgba(17,17,17,0.78) 100%)',
                                  }}
                                />
                                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                                  <div>
                                    <div className="text-[11px] text-white/75 font-medium">
                                      {preset.scope === 'international' ? '出境探索' : '国内漫游'}
                                    </div>
                                    <div className="mt-0.5 text-lg font-bold leading-snug">{preset.name}</div>
                                  </div>
                                  <span className="h-8 w-8 flex items-center justify-center rounded-full bg-white text-ink transition group-hover:scale-110">
                                    <Plus className="h-4 w-4" />
                                  </span>
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )
              : (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredTrips.map(trip => (
                      <TripCard key={trip.id} trip={trip} onSelect={onSelectTrip} />
                    ))}
                  </div>
                )}
        </main>
      </div>

      {/* Mobile Floating Black Bottom Dock + Circular + FAB (Exact Shot 1 & Shot 6!) */}
      <div className="safe-bottom pointer-events-none fixed bottom-0 left-0 right-0 z-40 px-4 pb-2 lg:hidden">
        <div className="pointer-events-auto mx-auto max-w-360px flex items-center justify-center gap-2.5">
          <nav className="flex flex-1 items-center justify-between rounded-full bg-obsidian p-1.5 shadow-[0_14px_34px_rgba(17,17,17,0.3)]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
                filter === 'all' ? 'bg-white text-ink' : 'bg-transparent text-white/65'
              }`}
            >
              <Home className="h-4 w-4" />
              {filter === 'all' && <span>首页</span>}
            </button>
            <button
              type="button"
              onClick={() => setFilter('domestic')}
              className={`flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
                filter === 'domestic' ? 'bg-white text-ink' : 'bg-transparent text-white/65'
              }`}
            >
              <MapPin className="h-4 w-4" />
              {filter === 'domestic' && <span>国内</span>}
            </button>
            <button
              type="button"
              onClick={() => setFilter('international')}
              className={`flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
                filter === 'international' ? 'bg-white text-ink' : 'bg-transparent text-white/65'
              }`}
            >
              <Globe2 className="h-4 w-4" />
              {filter === 'international' && <span>出境</span>}
            </button>
            <button
              type="button"
              onClick={() => setShowJoin(true)}
              className="flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent px-3 py-2 text-white/65"
            >
              <KeyRound className="h-4 w-4" />
            </button>
          </nav>

          <button
            type="button"
            onClick={() => openCreateWithPreset(undefined)}
            aria-label="规划新行程"
            className="h-12.5 w-12.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-obsidian text-white shadow-[0_14px_34px_rgba(17,17,17,0.3)] transition active:scale-95"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </div>

      {showCreate && (
        <CreateTripModal
          initialPresetName={presetToCreate}
          onClose={() => {
            setShowCreate(false)
            setPresetToCreate(undefined)
          }}
          onCreated={(tripId) => {
            setShowCreate(false)
            setPresetToCreate(undefined)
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
