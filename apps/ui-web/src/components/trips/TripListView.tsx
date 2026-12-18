import type { DestinationPreset, TripDTO, TripScope, UserPublic } from '@travelme/shared'
import { api, useDestinationPhoto } from '@travelme/client-core'
import { DESTINATION_PRESETS } from '@travelme/shared'
import { ArrowRight, Compass, Globe2, Home, KeyRound, LogOut, MapPin, Plus, Search, User, WifiOff, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { COVER_THEMES } from '../../lib/constants'
import { ProfileView } from '../profile/ProfileView'
import { BrandLogo } from '../ui/BrandLogo'
import { UserAvatar } from '../ui/UserAvatar'
import { CreateTripModal } from './CreateTripModal'
import { JoinTripModal } from './JoinTripModal'
import { TripCard } from './TripCard'

function PresetCoverImage({ preset, className }: { preset: DestinationPreset, className?: string }) {
  const photo = useDestinationPhoto(preset.name)
  const [failed, setFailed] = useState(false)
  const theme = COVER_THEMES[preset.coverTheme] ?? COVER_THEMES.sky

  useEffect(() => {
    setFailed(false)
  }, [photo])

  return (
    <div className="absolute inset-0" style={{ background: theme.gradient }}>
      {photo && !failed && (
        <img
          src={photo}
          alt={preset.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className={className || 'h-full w-full object-cover transition-transform duration-500 group-hover:scale-105'}
        />
      )}
    </div>
  )
}

interface TripListViewProps {
  user: UserPublic
  onUpdateUser: (next: UserPublic) => void
  onSelectTrip: (tripId: string) => void
  onLogout: () => void
  initialJoinCode?: string
  onJoinCodeConsumed?: () => void
}

type HomeTab = 'trips' | 'explore' | 'profile'

const FILTER_TABS: Array<{ key: 'all' | TripScope, label: string, icon: typeof Compass }> = [
  { key: 'all', label: '全部行程', icon: Compass },
  { key: 'domestic', label: '国内漫游', icon: MapPin },
  { key: 'international', label: '出境探索', icon: Globe2 },
]

function getTodayLabel(): string {
  const now = new Date()
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${now.getMonth() + 1}月${now.getDate()}日 · ${weekdays[now.getDay()]}`
}

export function TripListView({ user, onUpdateUser, onSelectTrip, onLogout, initialJoinCode, onJoinCodeConsumed }: TripListViewProps) {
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
    <div className="tm-sky-wash min-h-dvh flex bg-canvas pb-28 lg:pb-0">
      {/* Desktop Airy Floating-Style Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between p-4 lg:flex">
        <div className="h-full flex flex-col justify-between border border-black/[0.04] rounded-[28px] bg-surface p-4 shadow-[0_10px_32px_-14px_rgba(20,21,24,0.08)]">
          <div>
            <div className="mb-7 flex items-center gap-2.5 px-2 pt-1">
              <BrandLogo className="h-9.5 w-9.5 drop-shadow-[0_4px_10px_rgba(14,165,233,0.22)]" />
              <div>
                <div className="text-[18px] text-ink font-bold leading-none tracking-[-0.02em]">TravelMe</div>
                <div className="mt-1 text-[10px] text-subtle font-medium tracking-wider uppercase">Trip Planner</div>
              </div>
            </div>

            <nav className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('trips')}
                className={`w-full flex cursor-pointer items-center gap-3 border-0 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all ${
                  activeTab === 'trips'
                    ? 'bg-obsidian text-white font-semibold shadow-[0_6px_16px_-6px_rgba(20,21,24,0.35)]'
                    : 'bg-transparent text-muted hover:bg-soft hover:text-ink'
                }`}
              >
                <Home className="h-4 w-4 shrink-0" />
                <span>我的行程</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('explore')}
                className={`w-full flex cursor-pointer items-center gap-3 border-0 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all ${
                  activeTab === 'explore'
                    ? 'bg-obsidian text-white font-semibold shadow-[0_6px_16px_-6px_rgba(20,21,24,0.35)]'
                    : 'bg-transparent text-muted hover:bg-soft hover:text-ink'
                }`}
              >
                <Compass className="h-4 w-4 shrink-0" />
                <span>目的地灵感</span>
              </button>
              <button
                type="button"
                onClick={() => setShowJoin(true)}
                className="w-full flex cursor-pointer items-center gap-3 border-0 rounded-full bg-transparent px-3.5 py-2.5 text-sm text-muted font-medium transition-all hover:bg-soft hover:text-ink"
              >
                <KeyRound className="h-4 w-4 shrink-0" />
                <span>邀请码加入</span>
              </button>
            </nav>

            <div className="mt-6">
              <button
                type="button"
                onClick={() => openCreateWithPreset(undefined)}
                className="w-full d-btn-white py-2.5 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
                <span>开启新行程</span>
              </button>
            </div>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-2xl p-2 transition-all ${
              activeTab === 'profile'
                ? 'bg-obsidian text-white shadow-[0_8px_20px_-8px_rgba(20,21,24,0.35)]'
                : 'bg-canvas/80 hover:bg-soft'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              title="个人资料"
              aria-label="打开个人资料"
              aria-current={activeTab === 'profile' ? 'page' : undefined}
              className="min-w-0 flex flex-1 cursor-pointer items-center gap-2.5 border-0 rounded-xl bg-transparent p-0.5 text-left"
            >
              <UserAvatar
                name={user.name}
                avatarColor={user.avatarColor}
                avatarUrl={user.avatarUrl}
                className={`h-9 w-9 text-xs shadow-sm ${
                  activeTab === 'profile' ? 'ring-2 ring-white/30' : ''
                }`}
              />
              <div className="min-w-0">
                <div className={`truncate text-xs font-semibold ${activeTab === 'profile' ? 'text-white' : 'text-ink'}`}>{user.name}</div>
                <div className={`truncate text-[11px] ${activeTab === 'profile' ? 'text-white/65' : 'text-subtle'}`}>{user.email}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="退出登录"
              aria-label="退出登录"
              className={`h-8 w-8 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full transition ${
                activeTab === 'profile'
                  ? 'bg-white/12 text-white/80 hover:bg-white/20 hover:text-white'
                  : 'bg-surface text-subtle shadow-sm hover:text-ink'
              }`}
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="min-w-0 flex flex-1 flex-col">
        {/* Mobile Minimal Airy Top Bar (Roamify + Tripzo inspired) */}
        <header className="safe-top-header flex items-center justify-between px-5 pb-2 lg:hidden">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="flex cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left"
          >
            <UserAvatar
              name={user.name}
              avatarColor={user.avatarColor}
              avatarUrl={user.avatarUrl}
              className="h-10 w-10 text-sm shadow-[0_4px_12px_-4px_rgba(20,21,24,0.28)] ring-2 ring-surface"
            />
            <div>
              <div className="text-[11px] text-muted font-medium tabular-nums">{todayLabel}</div>
              <div className="text-sm text-ink font-semibold">
                你好，
                {user.name}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {offline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] text-muted shadow-sm">
                <WifiOff className="h-3 w-3" />
                离线
              </span>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="退出登录"
              aria-label="退出登录"
              className="h-10 w-10 d-icon-btn"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-1140px w-full flex-1 px-5 py-4 lg:px-8 lg:py-8">
          {/* Editorial Header + Search */}
          <section className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="hidden items-center gap-2 text-xs text-muted font-medium tabular-nums lg:flex">
                <span>{todayLabel}</span>
                <span>·</span>
                <span>
                  欢迎回来，
                  {user.name}
                </span>
                {offline && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted shadow-sm">
                    <WifiOff className="h-3 w-3" />
                    离线模式
                  </span>
                )}
              </div>

              <h1 className="m-0 text-[26px] text-ink font-bold leading-[1.2] tracking-[-0.025em] lg:mt-1.5 sm:text-[34px]">
                {activeTab === 'trips'
                  ? '准备出发，去向下一场风景'
                  : activeTab === 'explore'
                    ? '探索目的地灵感'
                    : '个人资料'}
              </h1>
            </div>

            {/* Search & Primary Actions */}
            {activeTab !== 'profile' && (
              <div className="flex items-center gap-2.5">
                <div className="relative flex-1 md:w-72">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 text-subtle -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder={activeTab === 'trips' ? '搜索目的地或行程...' : '搜索灵感目的地...'}
                    className="tm-glass-input h-11 w-full border border-black/[0.05] rounded-full bg-surface pl-10.5 pr-9 text-sm text-ink shadow-[0_4px_18px_-8px_rgba(20,21,24,0.08)] outline-none transition focus:border-ink/30 placeholder:text-subtle"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="清除搜索"
                      className="absolute right-3 top-1/2 h-6 w-6 flex cursor-pointer items-center justify-center border-0 rounded-full bg-soft text-muted -translate-y-1/2 hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="hidden shrink-0 sm:block">
                  <button
                    type="button"
                    onClick={() => setShowJoin(true)}
                    className="h-11 d-btn-white px-4 text-xs"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>邀请码</span>
                  </button>
                </div>

                <div className="hidden shrink-0 sm:block">
                  <button
                    type="button"
                    onClick={() => openCreateWithPreset(undefined)}
                    className="h-11 d-btn-black px-5 text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" />
                    <span>新建行程</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {activeTab === 'profile'
            ? (
                <div key="tab-profile" className="tm-tab-enter">
                  <ProfileView
                    user={user}
                    trips={trips}
                    onUpdateUser={onUpdateUser}
                    onSelectTrip={onSelectTrip}
                    onLogout={onLogout}
                  />
                </div>
              )
            : (
                <div key={`tab-${activeTab}`} className="tm-tab-enter">
                  {/* Pill Category Filter Bar (Roamify inspired) */}
                  <section className="mb-6 flex items-center justify-between gap-3">
                    <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
                      {FILTER_TABS.map((tab) => {
                        const active = filter === tab.key
                        const Icon = tab.icon
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setFilter(tab.key)}
                            className={`shrink-0 px-4 py-2 text-xs font-semibold ${
                              active ? 'd-pill-active' : 'd-pill-inactive'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{tab.label}</span>
                          </button>
                        )
                      })}
                    </div>

                    <span className="hidden shrink-0 rounded-full bg-surface px-3 py-1.5 text-xs text-muted font-medium tabular-nums shadow-sm sm:inline-block">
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
                              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                                {[1, 2, 3].map(n => (
                                  <div key={n} className="overflow-hidden rounded-[26px] bg-surface p-2.5 shadow-sm">
                                    <div className="aspect-[16/10] animate-pulse rounded-[20px] bg-soft" />
                                    <div className="p-3 space-y-2.5">
                                      <div className="h-5 w-2/3 animate-pulse rounded-full bg-soft" />
                                      <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-soft" />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )
                          : filteredTrips.length === 0
                            ? (
                                <div className="flex flex-col gap-6">
                                  <div className="d-card p-7 text-center sm:text-left">
                                    <h2 className="m-0 text-xl text-ink font-semibold tracking-[-0.015em]">
                                      {searchQuery ? '没有找到匹配的行程' : '还没有该分类下的行程'}
                                    </h2>
                                    <p className="mb-0 mt-1.5 text-sm text-muted">
                                      {searchQuery
                                        ? '换个关键词试试，或直接新建一段行程。'
                                        : '从下方目的地挑一个开始规划，或输入伙伴的邀请码加入。'}
                                    </p>
                                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                                      <button
                                        type="button"
                                        onClick={() => openCreateWithPreset(undefined)}
                                        className="d-btn-black px-5 py-2.5 text-xs"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                        <span>新建行程</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setShowJoin(true)}
                                        className="d-btn-white px-4 py-2.5 text-xs"
                                      >
                                        <KeyRound className="h-3.5 w-3.5" />
                                        <span>输入邀请码</span>
                                      </button>
                                    </div>
                                  </div>

                                  {!searchQuery && filteredPresets.length > 0 && (
                                    <div>
                                      <div className="mb-3.5 flex items-center justify-between">
                                        <span className="text-lg text-ink font-semibold tracking-[-0.015em]">精选目的地</span>
                                      </div>
                                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:grid-cols-2">
                                        {filteredPresets.slice(0, 6).map(preset => (
                                          <button
                                            key={preset.name}
                                            type="button"
                                            onClick={() => openCreateWithPreset(preset.name)}
                                            className="group relative h-48 cursor-pointer overflow-hidden border-0 rounded-[24px] bg-soft p-0 text-left shadow-[0_10px_28px_-14px_rgba(20,21,24,0.16)]"
                                          >
                                            <PresetCoverImage preset={preset} />
                                            <div
                                              className="absolute inset-0"
                                              style={{
                                                background: 'linear-gradient(180deg, rgba(20,21,24,0.06) 35%, rgba(20,21,24,0.74) 100%)',
                                              }}
                                            />
                                            <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                                              <div>
                                                <div className="text-[11px] text-white/80 font-medium">
                                                  {preset.scope === 'international' ? '出境' : '国内'}
                                                </div>
                                                <div className="mt-0.5 text-lg font-semibold leading-snug tracking-[-0.01em]">{preset.name}</div>
                                              </div>
                                              <span className="h-8 w-8 flex items-center justify-center rounded-full bg-white text-ink shadow-sm transition group-hover:scale-106">
                                                <Plus className="h-4 w-4" />
                                              </span>
                                            </div>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )
                            : (
                                <div className="flex flex-col gap-8">
                                  {filteredTrips.length === 1
                                    ? (
                                        <TripCard
                                          trip={filteredTrips[0]}
                                          onSelect={onSelectTrip}
                                          variant="featured"
                                        />
                                      )
                                    : (
                                        <div key={`trips-grid-${filter}`} className={`tm-stagger grid grid-cols-1 gap-6 ${filteredTrips.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-3'}`}>
                                          {filteredTrips.map(trip => (
                                            <TripCard key={trip.id} trip={trip} onSelect={onSelectTrip} />
                                          ))}
                                        </div>
                                      )}

                                  {showInspirationStrip && filteredPresets.length > 0 && (
                                    <section>
                                      <div className="mb-3.5 flex items-center justify-between">
                                        <div className="flex items-baseline gap-2.5">
                                          <h2 className="m-0 text-lg text-ink font-semibold tracking-[-0.015em]">目的地灵感</h2>
                                          <span className="text-xs text-subtle">点击快速创建路书</span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setActiveTab('explore')}
                                          className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs text-muted font-medium transition hover:text-ink"
                                        >
                                          <span>查看全部</span>
                                          <ArrowRight className="h-3.5 w-3.5" />
                                        </button>
                                      </div>

                                      <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:grid sm:grid-cols-3 -mx-5 sm:mx-0 sm:overflow-visible sm:px-0">
                                        {filteredPresets.slice(0, 3).map(preset => (
                                          <button
                                            key={preset.name}
                                            type="button"
                                            onClick={() => openCreateWithPreset(preset.name)}
                                            className="group relative h-40 w-60 shrink-0 cursor-pointer snap-start overflow-hidden border-0 rounded-[24px] bg-soft p-0 text-left shadow-[0_10px_28px_-14px_rgba(20,21,24,0.16)] sm:h-42 sm:w-auto"
                                          >
                                            <PresetCoverImage preset={preset} />
                                            <div
                                              className="absolute inset-0"
                                              style={{
                                                background: 'linear-gradient(180deg, rgba(20,21,24,0.06) 28%, rgba(20,21,24,0.72) 100%)',
                                              }}
                                            />
                                            <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-white">
                                              <div className="min-w-0">
                                                <div className="text-[10px] text-white/80 font-medium">
                                                  {preset.scope === 'international' ? '出境' : '国内'}
                                                </div>
                                                <div className="mt-0.5 truncate text-base font-semibold leading-snug tracking-[-0.01em]">
                                                  {preset.name}
                                                </div>
                                              </div>
                                              <span className="h-8 w-8 flex shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-sm">
                                                <Plus className="h-4 w-4" />
                                              </span>
                                            </div>
                                          </button>
                                        ))}
                                      </div>
                                    </section>
                                  )}
                                </div>
                              )
                      )
                    : (
                        filteredPresets.length === 0
                          ? (
                              <div className="d-card p-7 text-center">
                                <h2 className="m-0 text-lg text-ink font-semibold tracking-[-0.015em]">没有找到匹配的目的地</h2>
                                <p className="mb-0 mt-1.5 text-sm text-muted">
                                  你可以直接新建任意自定义目的地行程。
                                </p>
                              </div>
                            )
                          : (
                              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 sm:grid-cols-2">
                                {filteredPresets.map(preset => (
                                  <button
                                    key={preset.name}
                                    type="button"
                                    onClick={() => openCreateWithPreset(preset.name)}
                                    className="group relative h-56 cursor-pointer overflow-hidden border-0 rounded-[26px] bg-soft p-0 text-left shadow-[0_12px_32px_-14px_rgba(20,21,24,0.18)]"
                                  >
                                    <PresetCoverImage
                                      preset={preset}
                                      className="h-full w-full object-cover transition-transform duration-600 group-hover:scale-105"
                                    />
                                    <div
                                      className="absolute inset-0"
                                      style={{
                                        background: 'linear-gradient(180deg, rgba(20,21,24,0.12) 0%, rgba(20,21,24,0.04) 40%, rgba(20,21,24,0.78) 100%)',
                                      }}
                                    />
                                    <div className="absolute left-4 top-4">
                                      <span className="rounded-full bg-black/38 px-3 py-1 text-[11px] text-white/95 font-medium backdrop-blur-md">
                                        {preset.scope === 'international' ? '出境' : '国内'}
                                      </span>
                                    </div>
                                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1 text-xs text-white/82 font-medium">
                                          <MapPin className="h-3 w-3 shrink-0" />
                                          <span>{preset.baseCurrency}</span>
                                        </div>
                                        <div className="mt-0.5 truncate text-xl font-semibold leading-snug tracking-[-0.015em]">
                                          {preset.name}
                                        </div>
                                      </div>
                                      <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-md transition-transform group-hover:scale-106">
                                        <Plus className="h-4 w-4" />
                                      </span>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )
                      )}
                </div>
              )}
        </main>
      </div>

      {/* Floating Obsidian Pill Mobile Dock (Roamify + Planner. inspired) */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 flex justify-center px-5 pb-[max(env(safe-area-inset-bottom,0px),14px)] lg:hidden">
        <nav className="tm-floating-dock pointer-events-auto flex items-center gap-1.5 rounded-full p-2">
          <button
            type="button"
            onClick={() => setActiveTab('trips')}
            aria-label="我的行程"
            className={`tm-dock-item h-11 flex cursor-pointer items-center justify-center gap-2 border-0 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'trips'
                ? 'is-active bg-white px-4 text-ink shadow-sm'
                : 'w-11 bg-transparent text-white/70 hover:text-white'
            }`}
          >
            <Home className="h-4.5 w-4.5 shrink-0" />
            {activeTab === 'trips' && <span>行程</span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            aria-label="目的地灵感"
            className={`tm-dock-item h-11 flex cursor-pointer items-center justify-center gap-2 border-0 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'explore'
                ? 'is-active bg-white px-4 text-ink shadow-sm'
                : 'w-11 bg-transparent text-white/70 hover:text-white'
            }`}
          >
            <Compass className="h-4.5 w-4.5 shrink-0" />
            {activeTab === 'explore' && <span>灵感</span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            aria-label="个人资料"
            className={`tm-dock-item h-11 flex cursor-pointer items-center justify-center gap-2 border-0 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'profile'
                ? 'is-active bg-white px-4 text-ink shadow-sm'
                : 'w-11 bg-transparent text-white/70 hover:text-white'
            }`}
          >
            <User className="h-4.5 w-4.5 shrink-0" />
            {activeTab === 'profile' && <span>我的</span>}
          </button>

          <button
            type="button"
            onClick={() => openCreateWithPreset(undefined)}
            aria-label="新建行程"
            className="tm-dock-fab h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full bg-skyaccent text-white shadow-[0_4px_14px_-2px_rgba(14,165,233,0.55)] transition-all active:scale-95"
          >
            <Plus className="h-5 w-5" />
          </button>
        </nav>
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
          isAuthenticated
          onClose={() => {
            setShowJoin(false)
            if (initialJoinCode)
              onJoinCodeConsumed?.()
          }}
          onJoined={(tripId) => {
            setShowJoin(false)
            if (initialJoinCode)
              onJoinCodeConsumed?.()
            onSelectTrip(tripId)
          }}
        />
      )}
    </div>
  )
}
