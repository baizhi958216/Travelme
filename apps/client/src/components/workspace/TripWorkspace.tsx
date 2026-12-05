import type { ChecklistCategory, ItineraryItemDTO, TripDetailDTO, UserPublic } from '@travelme/shared'
import {
  ArrowLeft,
  CalendarDays,
  CheckSquare,
  Globe,
  MapPin,
  Share2,
  Sparkles,
  Users,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTripSync } from '../../hooks/useTripSync'
import { api } from '../../lib/api'
import { TripCoverIllustration } from '../ui/CartoonArt'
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
  ['itinerary', '行程', CalendarDays],
  ['expenses', '记账', Wallet],
  ['checklist', '清单', CheckSquare],
  ['collab', '协作', Users],
] as const

export function TripWorkspace({ tripId, user, onBack }: TripWorkspaceProps) {
  const [trip, setTrip] = useState<TripDetailDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<WorkspaceTab>('itinerary')
  const [selectedDay, setSelectedDay] = useState(0)
  const [toast, setToast] = useState('')
  const [copiedText, setCopiedText] = useState('')

  const [showItemModal, setShowItemModal] = useState(false)
  const [editingItem, setEditingItem] = useState<ItineraryItemDTO | null>(null)
  const [showExpenseModal, setShowExpenseModal] = useState(false)
  const [showAiDrawer, setShowAiDrawer] = useState(false)

  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current)
      window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800)
  }, [])

  const { connected: wsConnected, presence } = useTripSync({
    tripId,
    user,
    activeTab: tab,
    setTrip,
    onNotify: showToast,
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
          showToast('离线缓存模式')
      })
      .catch(err => showToast(err instanceof Error ? err.message : '加载失败'))
      .finally(() => {
        if (active)
          setLoading(false)
      })
    return () => {
      active = false
    }
  }, [tripId, showToast])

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
      }
      else {
        const res = await api.createItem(trip.id, payload)
        setTrip(prev => prev && !prev.items.some(i => i.id === res.item.id)
          ? { ...prev, items: [...prev.items, res.item] }
          : prev)
      }
    }
    catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败')
    }
  }

  async function handleDeleteItem(itemId: string) {
    if (!trip)
      return
    try {
      await api.deleteItem(trip.id, itemId)
      setTrip(prev => prev ? { ...prev, items: prev.items.filter(i => i.id !== itemId) } : prev)
    }
    catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败')
    }
  }

  async function handleMoveItem(index: number, delta: -1 | 1, dayItems: ItineraryItemDTO[]) {
    if (!trip)
      return
    const target = index + delta
    if (target < 0 || target >= dayItems.length)
      return
    const reordered = [...dayItems]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(target, 0, moved)
    const updates = reordered.map((it, idx) => ({ id: it.id, dayIndex: selectedDay, sortOrder: idx }))
    const updateMap = new Map(updates.map(u => [u.id, u.sortOrder]))
    setTrip(prev => prev
      ? {
          ...prev,
          items: prev.items.map(i => (updateMap.has(i.id) ? { ...i, sortOrder: updateMap.get(i.id)! } : i)),
        }
      : prev)
    await api.reorderItems(trip.id, updates).catch(() => {})
  }

  async function handleSaveExpense(payload: Record<string, unknown>) {
    if (!trip)
      return
    try {
      const res = await api.createExpense(trip.id, payload)
      setTrip(prev => prev && !prev.expenses.some(x => x.id === res.expense.id)
        ? { ...prev, expenses: [res.expense, ...prev.expenses] }
        : prev)
    }
    catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败')
    }
  }

  async function handleDeleteExpense(expenseId: string) {
    if (!trip)
      return
    await api.deleteExpense(trip.id, expenseId)
    setTrip(prev => prev ? { ...prev, expenses: prev.expenses.filter(e => e.id !== expenseId) } : prev)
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
      showToast(err instanceof Error ? err.message : '添加失败')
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
    showToast(`已复制${label}`)
    window.setTimeout(() => setCopiedText(''), 2000)
  }

  async function handleDeleteTrip() {
    if (!trip)
      return
    // eslint-disable-next-line no-alert
    if (!window.confirm('确定删除整个行程吗？删除后无法恢复。'))
      return
    await api.deleteTrip(trip.id)
    onBack()
  }

  if (loading || !trip) {
    return (
      <div className="min-h-100dvh flex items-center justify-center text-sm text-muted">
        加载中...
      </div>
    )
  }

  const currentDayCount = trip.items.filter(i => i.dayIndex === selectedDay).length

  return (
    <div className="min-h-100dvh pb-24 sm:pb-12">
      {toast && (
        <div className="fixed left-1/2 top-4 z-50 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs text-white font-semibold shadow-lg -translate-x-1/2">
          <Sparkles className="h-3.5 w-3.5 text-apricot" />
          {toast}
        </div>
      )}

      <div className="safe-top mx-auto max-w-920px px-3 pt-3 sm:px-4">
        <div className="mb-4 overflow-hidden card-soft">
          <div className="relative h-24 sm:h-28">
            <TripCoverIllustration theme={trip.coverTheme} scope={trip.scope} />
            <div className="absolute inset-0 flex flex-col justify-between px-3.5 py-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-white/90 px-3 py-1.5 text-xs text-ink font-bold shadow-sm"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  返回
                </button>

                <div className="flex items-center gap-2">
                  <div className="flex -space-x-1.5">
                    {presence.slice(0, 4).map(p => (
                      <div
                        key={p.userId}
                        title={`${p.name} 在线`}
                        style={{ backgroundColor: p.avatarColor }}
                        className="h-7 w-7 flex items-center justify-center border-2 border-white rounded-full text-[11px] text-white font-bold shadow-sm"
                      >
                        {p.name.slice(0, 1).toUpperCase()}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAiDrawer(true)}
                    className="inline-flex cursor-pointer items-center gap-1 border-0 rounded-full bg-white/90 px-2.5 py-1 text-[11px] text-lavender-dark font-bold shadow-sm"
                  >
                    <Sparkles className="h-3 w-3" />
                    AI
                  </button>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${
                    wsConnected ? 'bg-white/90 text-sage-dark' : 'bg-white/90 text-muted'
                  }`}
                  >
                    {wsConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                    {wsConnected ? `${Math.max(1, presence.length)}人` : '离线'}
                  </span>
                </div>
              </div>

              <div className="flex items-end justify-between gap-2">
                <div className="backdrop-blur-xs max-w-full rounded-2xl bg-white/88 px-3 py-1.5 shadow-sm">
                  <h1 className="m-0 truncate text-base text-ink font-extrabold sm:text-lg">{trip.title}</h1>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-0.5">
                      {trip.scope === 'international'
                        ? <Globe className="h-3 w-3 text-sky-dark" />
                        : <MapPin className="h-3 w-3 text-sage-dark" />}
                      {trip.destination}
                    </span>
                    <span>
                      {'· '}
                      {trip.startDate}
                      {' ~ '}
                      {trip.endDate.slice(5)}
                    </span>
                    <span>
                      {'· '}
                      {trip.timezone}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="hidden items-center justify-between border-t border-border/60 bg-surface px-4 py-2.5 sm:flex">
            <div className="flex gap-1.5">
              {WORKSPACE_TABS.map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    tab === key ? 'bg-sage text-white shadow-sm' : 'bg-transparent text-muted hover:bg-cream'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleCopy(trip.inviteCode, '邀请码')}
              className="btn-secondary text-xs !px-3 !py-1.5"
            >
              <Share2 className="h-3.5 w-3.5" />
              {trip.inviteCode}
            </button>
          </div>
        </div>

        {tab === 'itinerary' && (
          <ItineraryTab
            trip={trip}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            onAdd={() => {
              setEditingItem(null)
              setShowItemModal(true)
            }}
            onEdit={(item) => {
              setEditingItem(item)
              setShowItemModal(true)
            }}
            onDelete={handleDeleteItem}
            onMove={handleMoveItem}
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
      </div>

      <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md sm:hidden">
        <div className="grid grid-cols-4 px-2 pt-1.5">
          {WORKSPACE_TABS.map(([key, label, Icon]) => {
            const active = tab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex flex-col cursor-pointer items-center gap-0.5 border-0 bg-transparent py-1.5 ${
                  active ? 'text-sage-dark font-extrabold' : 'text-muted font-medium'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px]">{label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {showItemModal && (
        <ItemModal
          dayIndex={selectedDay}
          baseCurrency={trip.baseCurrency}
          timezone={trip.timezone}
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
            showToast(`AI 已同步 ${items.length} 项安排`)
          }}
        />
      )}
    </div>
  )
}
