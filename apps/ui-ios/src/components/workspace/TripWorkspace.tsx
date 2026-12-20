import type { ChecklistCategory, ItineraryItemDTO, PlaceSearchResultDTO, TripDetailDTO, UserPublic } from '@travelme/shared'
import type { ItineraryViewMode } from './ItineraryTab'
import { api, useDestinationPhoto, useTripSync } from '@travelme/client-core'
import { getTripDayCount } from '@travelme/shared'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckSquare,
  Compass,
  Globe2,
  Image as ImageIcon,
  MapPin,
  Pencil,
  Share2,
  Sparkles,
  Upload,
  Users,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { COVER_THEMES, getTripCountdownText } from '../../lib/constants'
import { searchPlacesSmart } from '../../lib/googleMaps'
import { GlassTabs } from '../liquid-glass/glass-tabs'
import { useFeedback } from '../ui/Feedback'
import { ImageCropModal } from '../ui/ImageCropModal'
import { SheetModal } from '../ui/SheetModal'
import { UserAvatar } from '../ui/UserAvatar'
import { AiDrawer } from './AiDrawer'
import { ChecklistTab } from './ChecklistTab'
import { CollabTab } from './CollabTab'
import { EditTripModal } from './EditTripModal'
import { ExpenseModal } from './ExpenseModal'
import { ExpensesTab } from './ExpensesTab'
import { ItemModal } from './ItemModal'
import { ItineraryTab } from './ItineraryTab'
import { ShareTripModal } from './ShareTripModal'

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
  const { message, modal } = useFeedback()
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
  const [showEditTripModal, setShowEditTripModal] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [coverInput, setCoverInput] = useState('')
  const [savingCover, setSavingCover] = useState(false)
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null)
  const [uploadingCover, setUploadingCover] = useState(false)
  const coverFileInputRef = useRef<HTMLInputElement | null>(null)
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

  async function handleUpdateTripMemo(memo: string) {
    if (!trip)
      return
    try {
      const res = await api.updateTrip(trip.id, { memo })
      setTrip(prev => prev ? { ...prev, memo: res.trip.memo } : prev)
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '保存行前备忘失败')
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

  async function handleUpdateChecklist(itemId: string, updates: { title: string, category: ChecklistCategory }) {
    if (!trip)
      return false
    try {
      const res = await api.updateChecklist(trip.id, itemId, updates)
      setTrip(prev => prev
        ? {
            ...prev,
            checklists: prev.checklists.map((c) => {
              if (c.id !== itemId)
                return c
              if (c.updatedAt && res.item.updatedAt && c.updatedAt > res.item.updatedAt)
                return c
              return {
                ...c,
                title: res.item.title,
                category: res.item.category,
                updatedAt: res.item.updatedAt,
              }
            }),
          }
        : prev)
      return true
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '修改失败')
      return false
    }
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

  function handleSelectCoverFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file)
      return
    if (!file.type.startsWith('image/')) {
      message.warning('请选择图片文件（JPG、PNG 或 WebP）')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      message.warning('原图过大，请选择 15MB 以内的图片')
      return
    }
    setPendingCoverFile(file)
  }

  async function handleConfirmCoverCrop(dataUrl: string) {
    if (!trip)
      return
    setUploadingCover(true)
    try {
      const uploaded = await api.uploadMedia(dataUrl)
      const res = await api.updateTrip(trip.id, { coverUrl: uploaded.url })
      setTrip(prev => prev ? { ...prev, coverUrl: res.trip.coverUrl } : prev)
      setCoverInput(res.trip.coverUrl)
      setPendingCoverFile(null)
      setShowCoverModal(false)
      message.success('封面已上传并更新')
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '封面上传失败')
    }
    finally {
      setUploadingCover(false)
    }
  }

  function handleDeleteTrip() {
    if (!trip)
      return
    modal.confirm({
      title: '确认删除整个行程？',
      content: '删除后行程路书、旅行账单与出行清单将无法恢复。',
      okText: '确认删除',
      okDanger: true,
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
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-canvas">
        <div className="h-11 w-11 flex items-center justify-center rounded-full bg-obsidian text-white">
          <Compass className="h-5 w-5 animate-spin" style={{ animationDuration: '2.5s' }} />
        </div>
        <span className="text-xs text-muted font-medium">正在打开行程...</span>
      </div>
    )
  }

  const currentDayCount = trip.items.filter(i => i.dayIndex === selectedDay).length
  const totalDays = getTripDayCount(trip.startDate, trip.endDate)
  const theme = COVER_THEMES[trip.coverTheme] ?? COVER_THEMES.sky
  const countdown = getTripCountdownText(trip.startDate, trip.endDate)
  const canEdit = trip.role === 'owner' || trip.role === 'editor'
  const isSingleDayView = tab === 'itinerary' && typeof itineraryView === 'number'
  const hasCoverPhoto = Boolean(photoUrl && !coverImgFailed)

  function handleChangeItineraryView(next: ItineraryViewMode) {
    setItineraryView(next)
    if (typeof next === 'number')
      setSelectedDay(next)
  }

  return (
    <div className={`tm-sky-wash min-h-dvh flex bg-canvas lg:pb-0 ${isSingleDayView ? 'pb-8' : 'pb-28'}`}>
      {/* Desktop Floating-Card Navigation Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between p-4 lg:flex">
        <div className="h-full flex flex-col justify-between border border-black/[0.04] rounded-[28px] bg-surface p-4 shadow-[0_10px_32px_-14px_rgba(20,21,24,0.08)]">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-5 w-full flex cursor-pointer items-center gap-2 border-0 rounded-full bg-soft/75 px-3.5 py-2 text-xs text-ink font-medium transition hover:bg-soft"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>返回全部行程</span>
            </button>

            <div className="mb-5 border-b border-border/80 px-2 pb-4">
              <div className="truncate text-[17px] text-ink font-semibold leading-snug tracking-[-0.015em]">
                {trip.title}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted tabular-nums">
                <MapPin className="h-3 w-3 shrink-0 text-subtle" />
                <span className="truncate">{trip.destination}</span>
                <span>·</span>
                <span className="shrink-0">
                  {totalDays}
                  天
                </span>
              </div>
            </div>

            <nav className="flex flex-col gap-1.5">
              {WORKSPACE_TABS.map((item) => {
                const Icon = item.icon
                const active = tab === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`w-full flex cursor-pointer items-center gap-3 border-0 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all ${
                      active
                        ? 'bg-obsidian text-white font-semibold shadow-[0_6px_16px_-6px_rgba(20,21,24,0.35)]'
                        : 'bg-transparent text-muted hover:bg-soft hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.fullLabel}</span>
                  </button>
                )
              })}
            </nav>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 rounded-full bg-canvas px-3 py-1.5 text-xs text-muted">
              <span className={`h-2 w-2 shrink-0 rounded-full ${wsConnected ? 'bg-[#16A34A]' : 'bg-subtle'}`} />
              <span className="truncate tabular-nums">
                {wsConnected
                  ? (presence.length > 1 ? `${presence.length} 人在线协作` : '已实时同步')
                  : '离线模式'}
              </span>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-canvas/80 p-2.5">
              <UserAvatar
                name={user.name}
                avatarColor={user.avatarColor}
                avatarUrl={user.avatarUrl}
                className="h-8.5 w-8.5 text-xs shadow-sm"
              />
              <div className="min-w-0">
                <div className="truncate text-xs text-ink font-semibold">{user.name}</div>
                <div className="truncate text-[11px] text-subtle">{user.email}</div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area (clean single focus column for non-map tabs, full split for itinerary) */}
      <div className="min-w-0 flex flex-1 flex-col">
        <div
          className={`mx-auto w-full flex flex-1 flex-col lg:px-7 lg:py-6 ${
            tab === 'itinerary' ? 'max-w-1320px' : 'max-w-900px'
          }`}
        >
          {/* Editorial Trip Header */}
          {isSingleDayView
            ? (
                <div className="hidden items-center justify-between gap-3 border border-black/[0.04] rounded-full bg-surface px-5 py-2.5 shadow-[0_6px_20px_-10px_rgba(20,21,24,0.08)] lg:flex">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <h1 className="m-0 truncate text-base text-ink font-semibold tracking-[-0.01em]">{trip.title}</h1>
                    <span className="text-border">|</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted tabular-nums">
                      {trip.scope === 'international'
                        ? <Globe2 className="h-3.5 w-3.5" />
                        : <MapPin className="h-3.5 w-3.5" />}
                      <span>{trip.destination}</span>
                      <span>·</span>
                      <span>
                        {trip.startDate.slice(5)}
                        {' – '}
                        {trip.endDate.slice(5)}
                      </span>
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAiDrawer(true)}
                      className="h-8.5 d-btn-white px-3.5 text-xs"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-skyaccent" />
                      <span>AI 规划</span>
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setShowEditTripModal(true)}
                        title="编辑行程信息"
                        aria-label="编辑行程信息"
                        className="h-8.5 w-8.5 d-icon-btn"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowShareModal(true)}
                      title="分享行程海报与邀请码"
                      aria-label="分享行程"
                      className="h-8.5 w-8.5 d-icon-btn"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            : (
                <div
                  className="relative min-h-52 flex flex-col justify-between overflow-hidden bg-cover bg-center text-white lg:min-h-56 lg:rounded-[28px] lg:shadow-[0_18px_44px_-18px_rgba(20,21,24,0.28)]"
                  style={{ background: theme.gradient }}
                >
                  {hasCoverPhoto
                    ? (
                        <img
                          src={photoUrl}
                          alt={trip.destination}
                          onError={() => setCoverImgFailed(true)}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      )
                    : (
                        <div className="pointer-events-none absolute inset-0 flex select-none items-center justify-end overflow-hidden pr-8">
                          <span className="text-[96px] text-white/[0.06] font-bold tracking-widest font-mono">
                            {trip.countryCode || 'TR'}
                          </span>
                        </div>
                      )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background: hasCoverPhoto
                        ? 'linear-gradient(180deg, rgba(20,21,24,0.34) 0%, rgba(20,21,24,0.12) 42%, rgba(20,21,24,0.78) 100%)'
                        : 'linear-gradient(180deg, rgba(20,21,24,0.08) 0%, rgba(20,21,24,0.34) 100%)',
                    }}
                  />

                  {/* Top Action Row (fixed on mobile so back/edit/share stay pinned while scrolling) */}
                  <div className="safe-top-header pointer-events-none fixed left-0 right-0 top-0 z-30 flex items-center justify-between px-4 lg:pointer-events-auto lg:relative lg:z-10 lg:px-6 lg:pt-5">
                    <button
                      type="button"
                      onClick={onBack}
                      aria-label="返回行程列表"
                      className="pointer-events-auto h-9.5 w-9.5 flex cursor-pointer items-center justify-center border border-black/[0.06] rounded-full bg-white/85 text-ink shadow-[0_6px_18px_-6px_rgba(20,21,24,0.22)] backdrop-blur-xl transition lg:hidden hover:bg-white active:scale-95"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>

                    <div className="hidden items-center gap-1.5 border border-white/15 rounded-full bg-black/28 px-3.5 py-1.5 text-xs text-white/95 font-medium backdrop-blur-md lg:inline-flex">
                      {trip.scope === 'international'
                        ? <Globe2 className="h-3.5 w-3.5" />
                        : <MapPin className="h-3.5 w-3.5" />}
                      <span>{trip.destination}</span>
                      <span className="opacity-60">·</span>
                      <span className="tabular-nums">{countdown.text}</span>
                    </div>

                    <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/82 p-1 shadow-[0_6px_18px_-6px_rgba(20,21,24,0.22)] backdrop-blur-xl lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => setShowEditTripModal(true)}
                            title="编辑行程信息"
                            aria-label="编辑行程信息"
                            className="h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-ink transition active:scale-95 lg:h-9 lg:w-9 lg:d-glass-btn"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCoverInput(trip.coverUrl || '')
                              setShowCoverModal(true)
                            }}
                            title="自定义封面图"
                            aria-label="自定义封面图"
                            className="h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-ink transition active:scale-95 lg:h-9 lg:w-9 lg:d-glass-btn"
                          >
                            <ImageIcon className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowShareModal(true)}
                        title="分享行程海报与邀请码"
                        aria-label="分享行程"
                        className="h-8.5 w-8.5 flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-ink transition active:scale-95 lg:h-9 lg:w-9 lg:d-glass-btn"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Title + Clean Glass Metadata & Overlapping Avatars */}
                  <div className="safe-top-header relative z-10 flex flex-col justify-between gap-3 px-4 pb-6 pt-20 sm:flex-row sm:items-end lg:px-6 lg:pb-6 lg:pt-8">
                    <div className="min-w-0">
                      <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-black/28 px-2.5 py-0.5 text-[11px] text-white/92 font-medium backdrop-blur-md lg:hidden">
                        {trip.scope === 'international'
                          ? <Globe2 className="h-3 w-3" />
                          : <MapPin className="h-3 w-3" />}
                        <span>{trip.destination}</span>
                        <span className="opacity-60">·</span>
                        <span className="tabular-nums">{countdown.text}</span>
                      </div>
                      <h1 className="m-0 truncate text-2xl font-bold leading-tight tracking-[-0.025em] sm:text-[32px]">
                        {trip.title}
                      </h1>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-white/92 tabular-nums">
                        <span className="inline-flex items-center gap-1.5 border border-white/20 rounded-full bg-white/18 px-3 py-1 backdrop-blur-md">
                          <Calendar className="h-3.5 w-3.5" />
                          {trip.startDate.slice(5)}
                          {' – '}
                          {trip.endDate.slice(5)}
                          {' · '}
                          {totalDays}
                          天
                        </span>
                        <span className="inline-flex items-center gap-1 border border-white/20 rounded-full bg-white/18 px-3 py-1 backdrop-blur-md">
                          <Wallet className="h-3.5 w-3.5" />
                          {trip.baseCurrency}
                        </span>
                      </div>
                    </div>

                    {/* Member Avatar Stack (Tripzo / Roamify inspired) */}
                    <div className="hidden items-center gap-2.5 border border-white/18 rounded-full bg-black/28 px-3 py-1.5 backdrop-blur-md sm:inline-flex">
                      <div className="flex items-center -space-x-2">
                        {trip.members.slice(0, 4).map(m => (
                          <UserAvatar
                            key={m.userId}
                            name={m.user.name}
                            avatarColor={m.user.avatarColor}
                            avatarUrl={m.user.avatarUrl}
                            className="h-7 w-7 text-[11px] ring-2 ring-white/80"
                          />
                        ))}
                      </div>
                      <span className="text-xs text-white/92 font-medium tabular-nums">
                        {trip.members.length}
                        {' 人同行'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

          {/* Content Container */}
          <div
            className={`relative z-20 flex flex-1 flex-col gap-5 bg-transparent px-4 lg:px-0 ${
              isSingleDayView
                ? 'pt-0 lg:mt-4'
                : 'pt-4 lg:mt-5 lg:pt-0'
            }`}
          >
            {/* Signature Conversational AI Prompt Bar (Planner. + Tripzo inspired) */}
            {!isSingleDayView && tab === 'itinerary' && (
              <button
                type="button"
                onClick={() => setShowAiDrawer(true)}
                className="tm-ai-shell w-full cursor-pointer border-0 text-left"
              >
                <div className="tm-ai-inner justify-between gap-3 px-4 py-2.5 sm:px-5 sm:py-3">
                  <div className="min-w-0 flex items-center gap-3">
                    <span className="h-8 w-8 flex shrink-0 items-center justify-center rounded-full bg-skyaccent-soft text-skyaccent">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm text-ink font-medium">
                        让 AI 为「
                        {trip.destination}
                        」规划每日行程、顺路优化或推荐美食...
                      </div>
                    </div>
                  </div>
                  <span className="h-8 w-8 flex shrink-0 items-center justify-center rounded-full bg-obsidian text-white">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </button>
            )}

            {/* Tablet Horizontal Tab Strip (hidden on mobile & lg+) */}
            {!isSingleDayView && (
              <div className="hidden items-center gap-2 lg:hidden md:flex">
                {WORKSPACE_TABS.map((item) => {
                  const active = tab === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTab(item.key)}
                      className={`px-4 py-2 text-xs font-semibold ${
                        active ? 'd-pill-active' : 'd-pill-inactive'
                      }`}
                    >
                      {item.fullLabel}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Active Tab View */}
            <main key={`workspace-tab-${tab}`} className="tm-tab-enter flex-1">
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
                  onUpdateTripMemo={handleUpdateTripMemo}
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
                  onUpdate={handleUpdateChecklist}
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
                  onOpenShare={() => setShowShareModal(true)}
                  onDeleteTrip={handleDeleteTrip}
                />
              )}
            </main>
          </div>
        </div>
      </div>

      {/* Floating Liquid Glass Tabs Dock */}
      {!isSingleDayView && (
        <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom,0px),14px)] lg:hidden">
          <div className="pointer-events-auto">
            <GlassTabs
              aria-label="行程视图切换"
              value={tab}
              onValueChange={(next) => {
                setTab(next)
                if (next === 'itinerary')
                  setItineraryView('overview')
              }}
              size="lg"
              highlightClassName="bg-white/95 shadow-[0_4px_14px_-3px_rgba(20,21,24,0.24),0_0_0_0.5px_rgba(20,21,24,0.1)]"
              className="border border-white/75 bg-white/42 shadow-[0_14px_34px_-12px_rgba(20,21,24,0.28)] backdrop-blur-xl"
              options={WORKSPACE_TABS.map((item) => {
                const Icon = item.icon
                return {
                  'value': item.key,
                  'label': item.label,
                  'aria-label': item.fullLabel,
                  'icon': <Icon className="h-4 w-4 shrink-0" />,
                }
              })}
            />
          </div>
        </div>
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
      {showEditTripModal && (
        <EditTripModal
          trip={trip}
          onClose={() => setShowEditTripModal(false)}
          onUpdated={(updated) => {
            setTrip(prev => prev ? { ...prev, ...updated } : prev)
            setShowEditTripModal(false)
            message.success('行程信息已更新')
          }}
        />
      )}
      {showShareModal && (
        <ShareTripModal
          trip={trip}
          user={user}
          coverPhotoUrl={hasCoverPhoto ? photoUrl : undefined}
          copiedText={copiedText}
          onCopy={handleCopy}
          onClose={() => setShowShareModal(false)}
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
            <input
              ref={coverFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSelectCoverFile}
              className="hidden"
            />

            <button
              type="button"
              disabled={uploadingCover || savingCover}
              onClick={() => coverFileInputRef.current?.click()}
              className="w-full flex cursor-pointer items-center gap-3 border border-border rounded-2xl border-dashed bg-canvas/70 px-4 py-3.5 text-left transition disabled:cursor-wait hover:border-ink/30 hover:bg-soft active:scale-[0.985]"
            >
              <span className="h-10 w-10 flex shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-sm">
                <Upload className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm text-ink font-semibold">上传本地图片并裁剪</div>
                <div className="text-[11px] text-subtle">点击此处选择 JPG / PNG / WebP（16:9 横幅）</div>
              </div>
            </button>

            <div className="flex items-center gap-2 px-1 text-[11px] text-subtle">
              <div className="h-px flex-1 bg-border/80" />
              <span>或粘贴网络图片链接</span>
              <div className="h-px flex-1 bg-border/80" />
            </div>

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

      {pendingCoverFile && (
        <ImageCropModal
          title="裁剪行程封面"
          subtitle="拖动调整视野，滑动缩放以匹配 16:9 封面比例"
          file={pendingCoverFile}
          aspect={16 / 9}
          shape="rect"
          outputWidth={1280}
          outputHeight={720}
          quality={0.85}
          confirmText="保存封面"
          submitting={uploadingCover}
          onCancel={() => setPendingCoverFile(null)}
          onConfirm={handleConfirmCoverCrop}
        />
      )}
    </div>
  )
}
