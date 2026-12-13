import type { ChecklistCategory, ItineraryItemDTO, PlaceSearchResultDTO, TripDetailDTO, UserPublic } from '@travelme/shared'
import type { ItineraryViewMode } from './ItineraryTab'
import { getTripDayCount } from '@travelme/shared'
import { App as AntdApp, Tooltip } from 'antd'
import {
  ArrowLeft,
  Bot,
  Calendar,
  CheckSquare,
  Compass,
  Copy,
  Globe2,
  Image as ImageIcon,
  MapPin,
  Share2,
  Users,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDestinationPhoto } from '../../hooks/useDestinationPhoto'
import { useTripSync } from '../../hooks/useTripSync'
import { api } from '../../lib/api'
import { COVER_THEMES, formatMoney, getTripCountdownText } from '../../lib/constants'
import { searchPlacesSmart } from '../../lib/googleMaps'
import { SheetModal } from '../ui/SheetModal'
import { AiDrawer } from './AiDrawer'
import { ChecklistTab } from './ChecklistTab'
import { CollabTab } from './CollabTab'
import { ExpenseModal } from './ExpenseModal'
import { ExpensesTab } from './ExpensesTab'
import { ItemModal } from './ItemModal'
import { ItineraryTab } from './ItineraryTab'

interface TripWorkspaceProps {
  tripId: string
  user: UserPublic
  onBack: () => void
}

type WorkspaceTab = 'itinerary' | 'expenses' | 'checklist' | 'collab'

const WORKSPACE_TABS = [
  { key: 'itinerary' as const, label: '日程', fullLabel: '行程路书', icon: Calendar },
  { key: 'expenses' as const, label: '账本', fullLabel: '旅行账本', icon: Wallet },
  { key: 'checklist' as const, label: '清单', fullLabel: '出行清单', icon: CheckSquare },
  { key: 'collab' as const, label: '伙伴', fullLabel: '同行伙伴', icon: Users },
]

export function TripWorkspace({ tripId, user, onBack }: TripWorkspaceProps) {
  const { message, modal } = AntdApp.useApp()
  const [trip, setTrip] = useState<TripDetailDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<WorkspaceTab>('itinerary')
  const [itineraryView, setItineraryView] = useState<ItineraryViewMode>('overview')
  const [selectedDay, setSelectedDay] = useState(0)
  const [copiedText, setCopiedText] = useState('')

  const [showItemModal, setShowItemModal] = useState(false)
  const [editingItem, setEditingItem] = useState<ItineraryItemDTO | null>(null)
  const [showExpenseModal, setShowExpenseModal] = useState(false)
  const [showAiDrawer, setShowAiDrawer] = useState(false)
  const [showCoverModal, setShowCoverModal] = useState(false)
  const [coverInput, setCoverInput] = useState('')
  const [savingCover, setSavingCover] = useState(false)
  const [coverImgFailed, setCoverImgFailed] = useState(false)
  const [geocoding, setGeocoding] = useState(false)

  const photoUrl = useDestinationPhoto(trip?.destination || '', trip?.coverUrl || '')

  useEffect(() => {
    setCoverImgFailed(false)
  }, [photoUrl])

  const notify = useCallback((msg: string) => {
    message.info(msg)
  }, [message])

  const { connected: wsConnected, presence } = useTripSync({
    tripId,
    user,
    activeTab: tab,
    setTrip,
    onNotify: notify,
  })

  useEffect(() => {
    let active = true
    setLoading(true)
    api.getTrip(tripId)
      .then((res) => {
        if (!active)
          return
        setTrip(res.trip)
        if (res.offline)
          message.warning('当前处于离线缓存模式')
      })
      .catch(err => message.error(err instanceof Error ? err.message : '加载失败'))
      .finally(() => {
        if (active)
          setLoading(false)
      })
    return () => {
      active = false
    }
  }, [tripId, message])

  const memberMap = useMemo(() => {
    const map = new Map<string, UserPublic>()
    for (const m of trip?.members ?? [])
      map.set(m.userId, m.user)
    return map
  }, [trip?.members])

  async function handleSaveItem(payload: Record<string, unknown>, editingId: string | null) {
    if (!trip)
      return
    try {
      if (editingId) {
        const res = await api.updateItem(trip.id, editingId, payload)
        setTrip(prev => prev ? { ...prev, items: prev.items.map(i => (i.id === res.item.id ? res.item : i)) } : prev)
        message.success('日程已更新')
      }
      else {
        const res = await api.createItem(trip.id, payload)
        setTrip(prev => prev && !prev.items.some(i => i.id === res.item.id)
          ? { ...prev, items: [...prev.items, res.item] }
          : prev)
        message.success('已添加到日程')
      }
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败')
    }
  }

  async function handleDeleteItem(itemId: string) {
    if (!trip)
      return
    try {
      await api.deleteItem(trip.id, itemId)
      setTrip(prev => prev ? { ...prev, items: prev.items.filter(i => i.id !== itemId) } : prev)
      message.success('已删除该项安排')
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  async function handleMoveItem(dayIndex: number, index: number, delta: -1 | 1, dayItems: ItineraryItemDTO[]) {
    if (!trip)
      return
    const target = index + delta
    if (target < 0 || target >= dayItems.length)
      return
    const reordered = [...dayItems]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(target, 0, moved)
    const updates = reordered.map((it, idx) => ({ id: it.id, dayIndex, sortOrder: idx }))
    const updateMap = new Map(updates.map(u => [u.id, u.sortOrder]))
    setTrip(prev => prev
      ? {
          ...prev,
          items: prev.items.map(i => (updateMap.has(i.id) ? { ...i, sortOrder: updateMap.get(i.id)! } : i)),
        }
      : prev)
    await api.reorderItems(trip.id, updates).catch(() => {})
  }

  async function handleMoveItemToDay(itemId: string, targetDayIndex: number) {
    if (!trip)
      return
    const nextOrder = trip.items.filter(i => i.dayIndex === targetDayIndex).length
    try {
      const res = await api.updateItem(trip.id, itemId, { dayIndex: targetDayIndex, sortOrder: nextOrder })
      setTrip(prev => prev
        ? { ...prev, items: prev.items.map(i => (i.id === res.item.id ? res.item : i)) }
        : prev)
      message.success(`已移至 Day ${targetDayIndex + 1}`)
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '移动失败')
    }
  }

  async function handleQuickAddItem(
    dayIndex: number,
    title: string,
    sortOrder: number,
    selectedPlace?: PlaceSearchResultDTO,
  ) {
    if (!trip)
      return
    try {
      let locationName = selectedPlace?.name || title
      let address = selectedPlace?.address || ''
      let lat: number | null = selectedPlace?.lat ?? null
      let lng: number | null = selectedPlace?.lng ?? null

      if (lat == null || lng == null) {
        try {
          const results = await searchPlacesSmart(title, { near: trip.destination, countryCode: trip.countryCode })
          if (results.length > 0) {
            const hit = results[0]
            locationName = hit.name || title
            address = hit.address
            lat = hit.lat
            lng = hit.lng
          }
        }
        catch {
          // Proceed without coordinates if search fails
        }
      }

      const res = await api.createItem(trip.id, {
        dayIndex,
        sortOrder,
        title,
        category: 'sightseeing',
        timezone: trip.timezone,
        locationName,
        address,
        lat,
        lng,
        currency: trip.baseCurrency,
        transitMode: 'none',
      })
      setTrip(prev => prev && !prev.items.some(i => i.id === res.item.id)
        ? { ...prev, items: [...prev.items, res.item] }
        : prev)
      message.success(lat != null ? `已添加「${title}」并在地图标点` : `已添加「${title}」`)
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '添加失败')
    }
  }

  async function handlePatchItem(itemId: string, patch: Record<string, unknown>) {
    if (!trip)
      return
    try {
      const res = await api.updateItem(trip.id, itemId, patch)
      setTrip(prev => prev
        ? { ...prev, items: prev.items.map(i => (i.id === res.item.id ? res.item : i)) }
        : prev)
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '更新失败')
    }
  }

  async function handleUpdateTripNotes(notes: string) {
    if (!trip)
      return
    try {
      const res = await api.updateTrip(trip.id, { notes })
      setTrip(prev => prev ? { ...prev, notes: res.trip.notes } : prev)
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '保存路书备注失败')
    }
  }

  async function handleBatchGeocode(dayFilter: number | 'all') {
    if (!trip || geocoding)
      return
    const targets = trip.items.filter(
      i => (dayFilter === 'all' || i.dayIndex === dayFilter)
        && (i.lat == null || i.lng == null)
        && Boolean(i.locationName.trim() || i.title.trim()),
    )
    if (targets.length === 0)
      return

    setGeocoding(true)
    let located = 0
    try {
      for (const item of targets) {
        const query = item.locationName.trim() || item.title.trim()
        try {
          const results = await searchPlacesSmart(query, { near: trip.destination, countryCode: trip.countryCode })
          if (results.length > 0) {
            const hit = results[0]
            const updated = await api.updateItem(trip.id, item.id, {
              locationName: item.locationName.trim() || hit.name,
              address: item.address || hit.address,
              lat: hit.lat,
              lng: hit.lng,
            })
            setTrip(prev => prev
              ? { ...prev, items: prev.items.map(i => (i.id === updated.item.id ? updated.item : i)) }
              : prev)
            located += 1
          }
        }
        catch {
          // continue next stop
        }
      }
      if (located > 0)
        message.success(`已自动定位 ${located} 个站点并绘制路径`)
      else
        message.warning('未能自动匹配坐标，请点击站点地点栏手动搜索')
    }
    finally {
      setGeocoding(false)
    }
  }

  async function handleSaveExpense(payload: Record<string, unknown>) {
    if (!trip)
      return
    try {
      const res = await api.createExpense(trip.id, payload)
      setTrip(prev => prev && !prev.expenses.some(x => x.id === res.expense.id)
        ? { ...prev, expenses: [res.expense, ...prev.expenses] }
        : prev)
      message.success('已记入账本')
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败')
    }
  }

  async function handleDeleteExpense(expenseId: string) {
    if (!trip)
      return
    await api.deleteExpense(trip.id, expenseId)
    setTrip(prev => prev ? { ...prev, expenses: prev.expenses.filter(e => e.id !== expenseId) } : prev)
    message.success('已删除消费记录')
  }

  async function handleAddChecklist(title: string, category: ChecklistCategory) {
    if (!trip)
      return
    try {
      const res = await api.createChecklist(trip.id, { title, category })
      setTrip(prev => prev && !prev.checklists.some(c => c.id === res.item.id)
        ? { ...prev, checklists: [res.item, ...prev.checklists] }
        : prev)
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '添加失败')
    }
  }

  async function handleToggleChecklist(itemId: string, current: boolean) {
    if (!trip)
      return
    setTrip(prev => prev
      ? { ...prev, checklists: prev.checklists.map(c => (c.id === itemId ? { ...c, isDone: !current } : c)) }
      : prev)
    await api.updateChecklist(trip.id, itemId, { isDone: !current }).catch(() => {})
  }

  async function handleDeleteChecklist(itemId: string) {
    if (!trip)
      return
    await api.deleteChecklist(trip.id, itemId)
    setTrip(prev => prev ? { ...prev, checklists: prev.checklists.filter(c => c.id !== itemId) } : prev)
  }

  function handleCopy(text: string, label: string) {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedText(label)
    message.success(`已复制${label}`)
    window.setTimeout(() => setCopiedText(''), 2000)
  }

  async function handleSaveCover(nextUrl: string) {
    if (!trip)
      return
    setSavingCover(true)
    try {
      const res = await api.updateTrip(trip.id, { coverUrl: nextUrl.trim() })
      setTrip(prev => prev ? { ...prev, coverUrl: res.trip.coverUrl } : prev)
      setShowCoverModal(false)
      message.success(nextUrl.trim() ? '封面已更新' : '已恢复目的地自动配图')
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '更新封面失败')
    }
    finally {
      setSavingCover(false)
    }
  }

  function handleDeleteTrip() {
    if (!trip)
      return
    modal.confirm({
      title: '确认删除整个行程？',
      content: '删除后行程路书、旅行账单与出行清单将无法恢复。',
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        await api.deleteTrip(trip.id)
        message.success('行程已删除')
        onBack()
      },
    })
  }

  if (loading || !trip) {
    return (
      <div className="min-h-100dvh flex flex-col items-center justify-center gap-3 bg-canvas">
        <div className="h-11 w-11 flex items-center justify-center rounded-full bg-obsidian text-white">
          <Compass className="h-5 w-5 animate-spin" style={{ animationDuration: '2.5s' }} />
        </div>
        <span className="text-xs text-muted font-medium">正在打开行程...</span>
      </div>
    )
  }

  const currentDayCount = trip.items.filter(i => i.dayIndex === selectedDay).length
  const totalDays = getTripDayCount(trip.startDate, trip.endDate)
  const totalSpent = trip.expenses.reduce((sum, e) => sum + e.baseAmount, 0)
  const checklistDone = trip.checklists.filter(c => c.isDone).length
  const checklistPct = trip.checklists.length ? Math.round((checklistDone / trip.checklists.length) * 100) : 0
  const theme = COVER_THEMES[trip.coverTheme] ?? COVER_THEMES.sky
  const countdown = getTripCountdownText(trip.startDate, trip.endDate)
  const canEdit = trip.role === 'owner' || trip.role === 'editor'
  const isSingleDayView = tab === 'itinerary' && typeof itineraryView === 'number'

  function handleChangeItineraryView(next: ItineraryViewMode) {
    setItineraryView(next)
    if (typeof next === 'number')
      setSelectedDay(next)
  }

  return (
    <div className={`min-h-100dvh flex bg-canvas lg:p-4 lg:pb-4 ${isSingleDayView ? 'pb-8' : 'pb-22'}`}>
      {/* Desktop Slim Dark Obsidian Sidebar Rail */}
      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-18 shrink-0 flex-col items-center justify-between rounded-[24px] bg-obsidian py-6 text-white lg:flex">
        <div className="flex flex-col items-center gap-6">
          <Tooltip title="返回全部行程" placement="right">
            <button
              type="button"
              onClick={onBack}
              className="h-10 w-10 flex cursor-pointer items-center justify-center border-0 rounded-full bg-white text-ink transition hover:scale-105"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
          </Tooltip>

          <nav className="flex flex-col items-center gap-3">
            {WORKSPACE_TABS.map((item) => {
              const Icon = item.icon
              const active = tab === item.key
              return (
                <Tooltip key={item.key} title={item.fullLabel} placement="right">
                  <button
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`h-11 w-11 flex cursor-pointer items-center justify-center border-0 rounded-full transition-all ${
                      active
                        ? 'bg-white text-ink'
                        : 'bg-transparent text-white/55 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                </Tooltip>
              )
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div
            title={user.name}
            style={{ backgroundColor: user.avatarColor || '#3B82F6' }}
            className="h-9 w-9 flex items-center justify-center rounded-full text-xs text-white font-bold ring-2 ring-white/25"
          >
            {user.name.slice(0, 1).toUpperCase()}
          </div>
        </div>
      </aside>

      {/* Center + Right Bento Workspace */}
      <div className="min-w-0 flex flex-1 flex-col gap-5 xl:flex-row lg:pl-5">
        {/* Main Column */}
        <div className="min-w-0 flex flex-1 flex-col">
          {/* Scenic Hero Photo Header: hidden in single-day focus mode to maximize itinerary space */}
          {isSingleDayView
            ? (
                <div className="hidden items-center justify-between gap-3 rounded-[20px] bg-surface px-4 py-2.5 shadow-[0_2px_10px_rgba(17,17,17,0.04)] lg:flex">
                  <div className="min-w-0 flex items-center gap-3">
                    <h1 className="m-0 truncate text-base text-ink font-bold">{trip.title}</h1>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted">
                      {trip.scope === 'international'
                        ? <Globe2 className="h-3.5 w-3.5" />
                        : <MapPin className="h-3.5 w-3.5" />}
                      <span>{trip.destination}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {trip.startDate.slice(5)}
                        {' – '}
                        {trip.endDate.slice(5)}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-canvas px-2.5 py-1 text-[11px] text-muted font-medium">
                      <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'bg-[#16A34A]' : 'bg-subtle'}`} />
                      <span className="tabular-nums">
                        {wsConnected
                          ? (presence.length > 1 ? `${presence.length} 人在线` : '已同步')
                          : '离线'}
                      </span>
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAiDrawer(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full bg-canvas px-3 py-1.5 text-xs text-ink font-semibold transition hover:bg-soft"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>AI 助手</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(trip.inviteCode, '邀请码')}
                      title="复制邀请码"
                      className="h-8 w-8 flex cursor-pointer items-center justify-center border-0 rounded-full bg-canvas text-ink transition hover:bg-soft"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            : (
                <div
                  className={`relative flex flex-col justify-between overflow-hidden bg-cover bg-center text-white lg:rounded-[26px] ${
                    tab === 'itinerary' ? 'min-h-40 lg:min-h-36' : 'min-h-48 lg:min-h-48'
                  }`}
                  style={{ background: theme.gradient }}
                >
                  {photoUrl && !coverImgFailed && (
                    <img
                      src={photoUrl}
                      alt={trip.destination}
                      onError={() => setCoverImgFailed(true)}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background: 'linear-gradient(180deg, rgba(17,17,17,0.38) 0%, rgba(17,17,17,0.08) 45%, rgba(17,17,17,0.74) 100%)',
                    }}
                  />

                  {/* Top Floating Circle Controls (respects iOS Dynamic Island & Android status bar) */}
                  <div className="safe-top-header relative z-10 flex items-center justify-between px-4 lg:px-6">
                    <button
                      type="button"
                      onClick={onBack}
                      aria-label="返回行程列表"
                      className="h-9 w-9 flex cursor-pointer items-center justify-center border-0 rounded-full bg-white/90 text-ink shadow-sm backdrop-blur-md transition lg:hidden hover:bg-white"
                    >
                      <ArrowLeft className="h-4.5 w-4.5" />
                    </button>

                    <span className="hidden items-center gap-1.5 rounded-full bg-black/35 px-3 py-1.5 text-xs font-medium backdrop-blur-md lg:inline-flex">
                      <span className={`h-2 w-2 rounded-full ${wsConnected ? 'bg-[#4ADE80]' : 'bg-white/40'}`} />
                      <span className="tabular-nums">
                        {wsConnected
                          ? (presence.length > 1 ? `${presence.length} 人在线协作` : '已实时同步')
                          : '离线模式'}
                      </span>
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAiDrawer(true)}
                        className="inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full bg-white/92 px-3 py-1.5 text-xs text-ink font-semibold shadow-sm backdrop-blur-md transition hover:bg-white"
                      >
                        <Bot className="h-3.5 w-3.5" />
                        <span>AI 助手</span>
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoverInput(trip.coverUrl || '')
                            setShowCoverModal(true)
                          }}
                          title="自定义封面图"
                          aria-label="自定义封面图"
                          className="h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55"
                        >
                          <ImageIcon className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopy(trip.inviteCode, '邀请码')}
                        title="复制邀请码"
                        aria-label="复制邀请码"
                        className="h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Title Overlay (flow layout prevents collision with top controls on notched phones) */}
                  <div className="relative z-10 px-4 pb-8 pt-6 lg:px-6 lg:pb-4 lg:pt-5">
                    <div className="flex items-center gap-1.5 text-xs text-white/85 font-medium">
                      {trip.scope === 'international'
                        ? <Globe2 className="h-3.5 w-3.5" />
                        : <MapPin className="h-3.5 w-3.5" />}
                      <span>{trip.destination}</span>
                      <span>·</span>
                      <span className="tabular-nums">{countdown.text}</span>
                    </div>
                    <h1 className="m-0 mt-0.5 truncate text-xl font-bold leading-tight tracking-tight sm:text-2xl">
                      {trip.title}
                    </h1>
                  </div>
                </div>
              )}

          {/* Content Container */}
          <div
            className={`relative z-20 flex flex-1 flex-col gap-4 bg-canvas px-4 lg:px-0 ${
              isSingleDayView
                ? 'pt-0 lg:mt-3.5'
                : 'rounded-t-[24px] pt-4 -mt-5 lg:mt-4 lg:rounded-none lg:pt-0'
            }`}
          >
            {/* Compact Metadata Chips (Hidden when focused on a single day) */}
            {!isSingleDayView && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-surface py-1 pl-1.5 pr-3 shadow-[0_2px_8px_rgba(17,17,17,0.04)]">
                    <span className="h-6 w-6 flex items-center justify-center rounded-full bg-obsidian text-white">
                      <Calendar className="h-3 w-3" />
                    </span>
                    <span className="text-xs text-ink font-semibold tabular-nums">
                      {trip.startDate.slice(5)}
                      {' – '}
                      {trip.endDate.slice(5)}
                      {' · '}
                      {totalDays}
                      天
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-full bg-surface py-1 pl-1.5 pr-3 shadow-[0_2px_8px_rgba(17,17,17,0.04)]">
                    <span className="h-6 w-6 flex items-center justify-center rounded-full bg-obsidian text-white">
                      <Users className="h-3 w-3" />
                    </span>
                    <span className="text-xs text-ink font-semibold tabular-nums">
                      {trip.members.length}
                      {' 人同行'}
                    </span>
                  </div>

                  <div className="hidden items-center gap-1.5 rounded-full bg-surface py-1 pl-1.5 pr-3 shadow-[0_2px_8px_rgba(17,17,17,0.04)] sm:inline-flex">
                    <span className="h-6 w-6 flex items-center justify-center rounded-full bg-obsidian text-white">
                      <Wallet className="h-3 w-3" />
                    </span>
                    <span className="text-xs text-ink font-semibold tabular-nums">
                      {trip.baseCurrency}
                    </span>
                  </div>
                </div>

                {/* Tablet Pill Tabs (hidden on lg+ where left sidebar rail handles navigation cleanly) */}
                <div className="hidden items-center gap-1.5 rounded-full bg-surface p-1 shadow-[0_2px_10px_rgba(17,17,17,0.04)] lg:hidden md:flex">
                  {WORKSPACE_TABS.map((item) => {
                    const active = tab === item.key
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTab(item.key)}
                        className={`cursor-pointer border-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                          active
                            ? 'bg-obsidian text-white'
                            : 'bg-transparent text-muted hover:text-ink'
                        }`}
                      >
                        {item.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Active Tab View */}
            <main className="flex-1">
              {tab === 'itinerary' && (
                <ItineraryTab
                  trip={trip}
                  canEdit={canEdit}
                  viewMode={itineraryView}
                  onChangeView={handleChangeItineraryView}
                  onAdd={(dayIdx) => {
                    setSelectedDay(dayIdx)
                    setEditingItem(null)
                    setShowItemModal(true)
                  }}
                  onQuickAdd={handleQuickAddItem}
                  onPatchItem={handlePatchItem}
                  onUpdateTripNotes={handleUpdateTripNotes}
                  onBatchGeocode={handleBatchGeocode}
                  geocoding={geocoding}
                  onEdit={(item) => {
                    setEditingItem(item)
                    setShowItemModal(true)
                  }}
                  onDelete={handleDeleteItem}
                  onMove={handleMoveItem}
                  onMoveToDay={handleMoveItemToDay}
                  onCopy={handleCopy}
                />
              )}

              {tab === 'expenses' && (
                <ExpensesTab
                  trip={trip}
                  memberMap={memberMap}
                  onAdd={() => setShowExpenseModal(true)}
                  onDelete={handleDeleteExpense}
                />
              )}

              {tab === 'checklist' && (
                <ChecklistTab
                  items={trip.checklists}
                  onAdd={handleAddChecklist}
                  onToggle={handleToggleChecklist}
                  onDelete={handleDeleteChecklist}
                />
              )}

              {tab === 'collab' && (
                <CollabTab
                  trip={trip}
                  user={user}
                  presence={presence}
                  copiedText={copiedText}
                  onCopy={handleCopy}
                  onDeleteTrip={handleDeleteTrip}
                />
              )}
            </main>
          </div>
        </div>

        {/* Right Bento Stat Sidebar on Desktop (hidden on itinerary tab to give full width to Roadbook + Map split) */}
        {tab !== 'itinerary' && (
          <aside className="hidden w-68 shrink-0 flex-col gap-4 xl:flex">
            <div className="d-card p-5">
              <div className="flex items-center justify-between text-xs text-muted font-medium">
                <span>行程站点数</span>
                <Calendar className="h-4 w-4 text-subtle" />
              </div>
              <div className="mt-2.5 text-3xl text-ink font-bold tracking-tight tabular-nums">
                {trip.items.length}
                <span className="ml-1 text-sm text-muted font-medium">站</span>
              </div>
            </div>

            <div className="d-card p-5">
              <div className="flex items-center justify-between text-xs text-muted font-medium">
                <span>
                  已记录花费 (
                  {trip.baseCurrency}
                  )
                </span>
                <Wallet className="h-4 w-4 text-subtle" />
              </div>
              <div className="mt-2.5 truncate text-3xl text-ink font-bold tracking-tight tabular-nums">
                {formatMoney(totalSpent, trip.baseCurrency)}
              </div>
            </div>

            <div className="d-card p-5">
              <div className="flex items-center justify-between text-xs text-muted font-medium">
                <span>行前清单进度</span>
                <CheckSquare className="h-4 w-4 text-subtle" />
              </div>
              <div className="mt-2.5 text-3xl text-ink font-bold tracking-tight tabular-nums">
                {checklistPct}
                %
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-soft">
                <div className="h-full rounded-full bg-obsidian transition-all" style={{ width: `${checklistPct}%` }} />
              </div>
            </div>

            {/* Soft Sky-Tinted Invite Friends Card (Exact Shot 2 Bottom-Right!) */}
            <div
              className="flex flex-1 flex-col justify-between rounded-[22px] p-5 text-center shadow-[0_2px_16px_rgba(17,17,17,0.04)]"
              style={{
                background: 'linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 52%, #CFE2FF 100%)',
              }}
            >
              <div>
                <h3 className="m-0 text-base text-ink font-bold">邀请同行伙伴</h3>
                <p className="mb-0 mt-1 text-xs text-muted leading-relaxed">
                  分享邀请码，和朋友实时共同规划路线与分摊账单。
                </p>
              </div>

              <div className="my-5 flex flex-col items-center gap-2">
                <div className="flex items-center justify-center -space-x-2">
                  {trip.members.slice(0, 4).map(m => (
                    <span
                      key={m.userId}
                      style={{ backgroundColor: m.user.avatarColor || '#141416' }}
                      className="h-10 w-10 flex items-center justify-center rounded-full text-xs text-white font-bold shadow-sm ring-2 ring-white"
                    >
                      {m.user.name.slice(0, 1).toUpperCase()}
                    </span>
                  ))}
                </div>
                <span className="text-xs text-ink font-semibold tracking-widest font-mono">
                  {trip.inviteCode}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(trip.inviteCode, '邀请码')}
                className="h-10 w-full inline-flex cursor-pointer items-center justify-center gap-1.5 border-0 rounded-full bg-white text-xs text-ink font-semibold shadow-sm transition hover:bg-obsidian hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedText === '邀请码' ? '已复制邀请码' : '+ 复制邀请码'}</span>
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Clean Native-Style Bottom Tab Bar on Mobile (hidden when focused inside a single-day sub-page) */}
      {!isSingleDayView && (
        <nav className="safe-bottom-bar fixed bottom-0 left-0 right-0 z-40 border-t border-border/80 bg-surface/95 px-2 pt-1.5 backdrop-blur-md lg:hidden">
          <div className="grid grid-cols-4 mx-auto max-w-440px">
            {WORKSPACE_TABS.map((item) => {
              const Icon = item.icon
              const active = tab === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key)
                    if (item.key === 'itinerary')
                      setItineraryView('overview')
                  }}
                  className={`flex flex-col cursor-pointer items-center justify-center gap-0.5 border-0 bg-transparent py-1.5 text-[11px] font-semibold transition ${
                    active ? 'text-ink' : 'text-subtle'
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {showItemModal && (
        <ItemModal
          dayIndex={selectedDay}
          baseCurrency={trip.baseCurrency}
          timezone={trip.timezone}
          destination={trip.destination}
          countryCode={trip.countryCode}
          editingItem={editingItem}
          defaultSortOrder={currentDayCount}
          onClose={() => setShowItemModal(false)}
          onSave={handleSaveItem}
        />
      )}

      {showExpenseModal && (
        <ExpenseModal
          baseCurrency={trip.baseCurrency}
          currentUserId={user.id}
          members={trip.members}
          onClose={() => setShowExpenseModal(false)}
          onSave={handleSaveExpense}
        />
      )}

      {showAiDrawer && (
        <AiDrawer
          tripId={trip.id}
          destination={trip.destination}
          onClose={() => setShowAiDrawer(false)}
          onItemsAdded={(items, replaced) => {
            setTrip((prev) => {
              if (!prev)
                return prev
              if (replaced)
                return { ...prev, items }
              const existingIds = new Set(prev.items.map(i => i.id))
              return { ...prev, items: [...prev.items, ...items.filter(i => !existingIds.has(i.id))] }
            })
            message.success(`行程助手已同步 ${items.length} 项安排`)
          }}
        />
      )}
      {showCoverModal && (
        <SheetModal
          title="行程"
          mutedTitle="封面设置"
          onClose={() => setShowCoverModal(false)}
          maxWidth={440}
          footer={(
            <div className="flex items-center gap-2.5">
              {trip.coverUrl && (
                <button
                  type="button"
                  disabled={savingCover}
                  onClick={() => handleSaveCover('')}
                  className="h-11 d-btn-white flex-1 text-sm ring-1 ring-border"
                >
                  恢复自动配图
                </button>
              )}
              <button
                type="button"
                disabled={savingCover}
                onClick={() => handleSaveCover(coverInput)}
                className="h-11 d-btn-black flex-1 text-sm"
              >
                {savingCover ? '正在保存...' : '保存封面'}
              </button>
            </div>
          )}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3.5 d-row">
              <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
                <ImageIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-subtle font-medium">图片链接 (HTTPS URL)</div>
                <input
                  type="url"
                  value={coverInput}
                  onChange={e => setCoverInput(e.target.value)}
                  placeholder="粘贴自定义封面图 URL，留空则自动匹配目的地风景图"
                  className="mt-0.5 w-full border-0 bg-transparent p-0 text-sm text-ink font-semibold outline-none placeholder:text-subtle/70 placeholder:font-normal"
                />
              </div>
            </div>
            <p className="m-0 px-1 text-xs text-muted leading-relaxed">
              留空时会自动根据目的地「
              {trip.destination}
              」动态拉取实拍风景图。
            </p>
          </div>
        </SheetModal>
      )}
    </div>
  )
}
