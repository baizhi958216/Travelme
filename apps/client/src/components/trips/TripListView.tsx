import type { TripDTO, TripScope, UserPublic } from '@travelme/shared'
import { DESTINATION_PRESETS } from '@travelme/shared'
import { ArrowRight, Compass, Home, KeyRound, LogOut, MapPin, Plus, Search, WifiOff, X } from 'lucide-react'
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

type HomeTab = 'trips' | 'explore'

const FILTER_TABS: Array<{ key: 'all' | TripScope, label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'domestic', label: '国内漫游' },
  { key: 'international', label: '出境探索' },
]

function getTodayLabel(): string {
  const now = new Date()
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${now.getMonth() + 1}月${now.getDate()}日 · ${weekdays[now.getDay()]}`
}

export function TripListView({ user, onSelectTrip, onLogout, initialJoinCode }: TripListViewProps) {
  const [trips, setTrips] = useState<TripDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [activeTab, setActiveTab] = useState<HomeTab>('trips')
  const [filter, setFilter] = useState<'all' | TripScope>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [presetToCreate, setPresetToCreate] = useState<string | undefined>(undefined)
  const [showJoin, setShowJoin] = useState(Boolean(initialJoinCode))

  const todayLabel = useMemo(() => getTodayLabel(), [])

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

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return DESTINATION_PRESETS.filter((p) => {
      if (filter !== 'all' && p.scope !== filter)
        return false
      if (!q)
        return true
      return p.name.toLowerCase().includes(q)
    })
  }, [filter, searchQuery])

  function openCreateWithPreset(presetName?: string) {
    setPresetToCreate(presetName)
    setShowCreate(true)
  }

  const showInspirationStrip = activeTab === 'trips' && !loading && !searchQuery && filteredTrips.length > 0 && filteredTrips.length <= 2

  return (
    <div className="min-h-100dvh flex bg-canvas pb-26 lg:p-4 lg:pb-4">
      {/* Desktop Slim Dark Obsidian Sidebar Rail */}
      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-18 shrink-0 flex-col items-center justify-between rounded-[24px] bg-obsidian py-6 text-white lg:flex">
        <div className="flex flex-col items-center gap-6">
          <div className="h-10 w-10 flex items-center justify-center rounded-full bg-white text-ink">
            <Compass className="h-5 w-5" />
          </div>

          <nav className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('trips')}
              title="我的行程"
              className={`h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full transition-all ${
                activeTab === 'trips'
                  ? 'bg-white text-ink'
                  : 'bg-transparent text-white/55 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Home className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              title="目的地灵感"
              className={`h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full transition-all ${
                activeTab === 'explore'
                  ? 'bg-white text-ink'
                  : 'bg-transparent text-white/55 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Compass className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowJoin(true)}
              title="邀请码加入"
              className="h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-white/55 transition-all hover:bg-white/10 hover:text-white"
            >
              <KeyRound className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => openCreateWithPreset(undefined)}
              title="新建行程"
              className="h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full bg-white/12 text-white transition-all hover:bg-white hover:text-ink"
            >
              <Plus className="h-5 w-5" />
            </button>
          </nav>
        </div>

        <div className="flex flex-col items-center gap-3">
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
        {/* Mobile Minimal Editorial Top Bar */}
        <header className="safe-top flex items-center justify-between px-4 pb-1 pt-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <span className="text-[19px] text-ink font-bold tracking-tight">
              Travel
              <span className="font-serif-italic font-normal">me</span>
            </span>
            <span className="h-3.5 w-1px bg-border" />
            <span className="text-xs text-muted font-medium tabular-nums">
              {todayLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              title={user.name}
              style={{ backgroundColor: user.avatarColor || '#181B20' }}
              className="h-8.5 w-8.5 flex items-center justify-center rounded-full text-xs text-white font-bold shadow-[0_2px_8px_rgba(17,17,17,0.12)]"
            >
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="退出登录"
              aria-label="退出登录"
              className="h-8.5 w-8.5 d-icon-btn"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-1140px w-full flex-1 px-4 pt-4 sm:px-6 lg:pt-6">
          {/* Editorial Greeting + Search & Actions */}
          <section className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-subtle font-medium tabular-nums lg:inline">
                  {todayLabel}
                </span>
                <span className="hidden text-subtle lg:inline">·</span>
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

              <h1 className="m-0 mt-1.5 text-[28px] text-ink font-bold leading-[1.18] tracking-tight sm:text-4xl">
                {activeTab === 'trips'
                  ? (
                      <>
                        下一站，
                        <span className="text-muted font-medium">想去哪儿？</span>
                      </>
                    )
                  : (
                      <>
                        发现灵感，
                        <span className="text-muted font-medium">开启旅程</span>
                      </>
                    )}
              </h1>
            </div>

            {/* Search Pill + Desktop Primary Actions */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 md:w-68">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 text-subtle -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={activeTab === 'trips' ? '搜索目的地或行程...' : '搜索灵感目的地...'}
                  className="h-11 w-full border-0 rounded-full bg-surface pl-10.5 pr-9 text-sm text-ink shadow-[0_2px_12px_rgba(17,17,17,0.04)] outline-none transition placeholder:text-subtle focus:ring-2 focus:ring-ink/15"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="清除搜索"
                    className="absolute right-2.5 top-1/2 h-6 w-6 flex cursor-pointer items-center justify-center border-0 rounded-full bg-canvas text-muted -translate-y-1/2 hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowJoin(true)}
                className="hidden h-11 d-btn-white shrink-0 px-4.5 text-sm sm:inline-flex"
              >
                <KeyRound className="h-4 w-4" />
                <span>邀请码</span>
              </button>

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

          {/* Single Scope Filter Bar (no longer duplicated in mobile dock) */}
          <section className="mb-5 flex items-center justify-between gap-3">
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`shrink-0 px-4 py-1.5 text-xs font-semibold sm:px-4.5 sm:py-2 sm:text-sm ${
                      active ? 'd-pill-active' : 'd-pill-inactive'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <span className="shrink-0 text-xs text-muted font-medium tabular-nums">
              {activeTab === 'trips'
                ? `${filteredTrips.length} 个行程`
                : `${filteredPresets.length} 个目的地`}
            </span>
          </section>

          {/* View 1: My Trips */}
          {activeTab === 'trips'
            ? (
                loading
                  ? (
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                        {[1, 2, 3].map(n => (
                          <div key={n} className="rounded-[24px] bg-surface p-2.5 shadow-[0_4px_20px_-6px_rgba(17,17,17,0.06)]">
                            <div className="aspect-[16/10] animate-pulse rounded-[18px] bg-soft" />
                            <div className="mt-3.5 px-2 pb-1.5 space-y-2.5">
                              <div className="h-4 w-2/3 animate-pulse rounded-full bg-soft" />
                              <div className="h-3 w-1/2 animate-pulse rounded-full bg-soft" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  : filteredTrips.length === 0
                    ? (
                        <div className="flex flex-col gap-6">
                          <div className="rounded-[24px] bg-surface p-6 shadow-[0_4px_20px_-6px_rgba(17,17,17,0.06)]">
                            <h2 className="m-0 text-lg text-ink font-bold tracking-tight">
                              {searchQuery ? '没有找到匹配的行程' : '还没有该分类下的行程'}
                            </h2>
                            <p className="mb-0 mt-1 text-sm text-muted">
                              {searchQuery
                                ? '换个关键词试试，或直接规划一段新旅程。'
                                : '从下方热门目的地挑一个灵感，或输入伙伴的邀请码加入。'}
                            </p>
                            <div className="mt-4 flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => openCreateWithPreset(undefined)}
                                className="d-btn-black px-4.5 py-2 text-xs"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>新建行程</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowJoin(true)}
                                className="d-btn-white px-4 py-2 text-xs shadow-none ring-1 ring-border"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>输入邀请码</span>
                              </button>
                            </div>
                          </div>

                          {!searchQuery && filteredPresets.length > 0 && (
                            <div>
                              <div className="mb-3 flex items-center justify-between">
                                <span className="text-xs text-muted font-semibold">热门目的地灵感</span>
                              </div>
                              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:grid-cols-2">
                                {filteredPresets.slice(0, 6).map((preset) => {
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
                                          background: 'linear-gradient(180deg, rgba(17,17,17,0.05) 38%, rgba(17,17,17,0.78) 100%)',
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
                        <div className="flex flex-col gap-7">
                          {/* Featured Hero Card when only 1 trip; balanced grid otherwise */}
                          {filteredTrips.length === 1
                            ? (
                                <TripCard
                                  trip={filteredTrips[0]}
                                  onSelect={onSelectTrip}
                                  variant="featured"
                                />
                              )
                            : (
                                <div className={`grid grid-cols-1 gap-5 ${filteredTrips.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-3'}`}>
                                  {filteredTrips.map(trip => (
                                    <TripCard key={trip.id} trip={trip} onSelect={onSelectTrip} />
                                  ))}
                                </div>
                              )}

                          {/* Compact Destination Inspiration Strip when trips are few */}
                          {showInspirationStrip && filteredPresets.length > 0 && (
                            <section>
                              <div className="mb-3 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <h2 className="m-0 text-sm text-ink font-bold tracking-tight">下一站灵感</h2>
                                  <span className="text-xs text-subtle">点击快速创建</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('explore')}
                                  className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs text-muted font-semibold transition hover:text-ink"
                                >
                                  <span>查看全部</span>
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-1 sm:grid sm:grid-cols-3 -mx-4 sm:mx-0 sm:overflow-visible sm:px-0">
                                {filteredPresets.slice(0, 3).map((preset) => {
                                  const photo = getDestinationPhoto(preset.name)
                                  return (
                                    <button
                                      key={preset.name}
                                      type="button"
                                      onClick={() => openCreateWithPreset(preset.name)}
                                      className="group relative h-36 w-56 shrink-0 cursor-pointer snap-start overflow-hidden border-0 rounded-[20px] bg-soft p-0 text-left shadow-[0_6px_18px_-6px_rgba(17,17,17,0.08)] transition-all duration-300 sm:h-40 sm:w-auto hover:-translate-y-0.5"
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
                                          background: 'linear-gradient(180deg, rgba(17,17,17,0.04) 28%, rgba(17,17,17,0.74) 100%)',
                                        }}
                                      />
                                      <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-white">
                                        <div className="min-w-0">
                                          <div className="text-[10px] text-white/75 font-medium">
                                            {preset.scope === 'international' ? '出境探索' : '国内漫游'}
                                          </div>
                                          <div className="mt-0.5 truncate text-[15px] font-bold leading-snug">
                                            {preset.name}
                                          </div>
                                        </div>
                                        <span className="h-7 w-7 flex shrink-0 items-center justify-center rounded-full bg-white/95 text-ink transition group-hover:scale-108">
                                          <Plus className="h-3.5 w-3.5" />
                                        </span>
                                      </div>
                                    </button>
                                  )
                                })}
                              </div>
                            </section>
                          )}
                        </div>
                      )
              )
            : (
                /* View 2: Explore Destination Presets */
                filteredPresets.length === 0
                  ? (
                      <div className="rounded-[24px] bg-surface p-6 shadow-[0_4px_20px_-6px_rgba(17,17,17,0.06)]">
                        <h2 className="m-0 text-lg text-ink font-bold tracking-tight">没有找到匹配的目的地</h2>
                        <p className="mb-0 mt-1 text-sm text-muted">
                          你可以直接新建任意自定义目的地行程。
                        </p>
                      </div>
                    )
                  : (
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:grid-cols-2">
                        {filteredPresets.map((preset) => {
                          const photo = getDestinationPhoto(preset.name)
                          return (
                            <button
                              key={preset.name}
                              type="button"
                              onClick={() => openCreateWithPreset(preset.name)}
                              className="group relative h-56 cursor-pointer overflow-hidden border-0 rounded-[22px] bg-soft p-0 text-left shadow-[0_6px_22px_-6px_rgba(17,17,17,0.08)] transition-all duration-300 hover:-translate-y-1"
                            >
                              <img
                                src={photo}
                                alt={preset.name}
                                loading="lazy"
                                className="h-full w-full object-cover transition-transform duration-600 group-hover:scale-106"
                              />
                              <div
                                className="absolute inset-0"
                                style={{
                                  background: 'linear-gradient(180deg, rgba(17,17,17,0.08) 0%, rgba(17,17,17,0.04) 40%, rgba(17,17,17,0.78) 100%)',
                                }}
                              />
                              <div className="absolute left-3.5 top-3.5">
                                <span className="rounded-full bg-black/32 px-2.5 py-1 text-[11px] text-white/95 font-medium backdrop-blur-md">
                                  {preset.scope === 'international' ? '出境探索' : '国内漫游'}
                                </span>
                              </div>
                              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 text-xs text-white/80 font-medium">
                                    <MapPin className="h-3 w-3 shrink-0" />
                                    <span>{preset.baseCurrency}</span>
                                  </div>
                                  <div className="mt-0.5 truncate text-xl font-bold leading-snug tracking-tight">
                                    {preset.name}
                                  </div>
                                </div>
                                <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-white text-ink transition group-hover:scale-110">
                                  <Plus className="h-4 w-4" />
                                </span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )
              )}
        </main>
      </div>

      {/* Mobile Floating Black Bottom Dock — Distinct Top-level Destinations (No Duplicate Filters) */}
      <div className="safe-bottom pointer-events-none fixed bottom-0 left-0 right-0 z-40 px-4 pb-2 lg:hidden">
        <div className="pointer-events-auto mx-auto max-w-320px flex items-center justify-center gap-2.5">
          <nav className="flex flex-1 items-center justify-between rounded-full bg-obsidian p-1.5 shadow-[0_14px_34px_rgba(17,17,17,0.28)]">
            <button
              type="button"
              onClick={() => setActiveTab('trips')}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-0 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'trips' ? 'bg-white text-ink' : 'bg-transparent text-white/65'
              }`}
            >
              <Home className="h-4 w-4 shrink-0" />
              <span>行程</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-0 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'explore' ? 'bg-white text-ink' : 'bg-transparent text-white/65'
              }`}
            >
              <Compass className="h-4 w-4 shrink-0" />
              <span>灵感</span>
            </button>
            <button
              type="button"
              onClick={() => setShowJoin(true)}
              aria-label="邀请码加入"
              className="flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent px-3.5 py-2 text-white/65 transition hover:text-white"
            >
              <KeyRound className="h-4 w-4" />
            </button>
          </nav>

          <button
            type="button"
            onClick={() => openCreateWithPreset(undefined)}
            aria-label="规划新行程"
            className="h-12.5 w-12.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-obsidian text-white shadow-[0_14px_34px_rgba(17,17,17,0.28)] transition active:scale-95"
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
