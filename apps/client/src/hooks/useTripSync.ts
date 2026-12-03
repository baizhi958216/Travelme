import type { PresenceUser, TripDetailDTO, UserPublic, WsServerEvent } from '@travelme/shared'
import { useEffect, useRef, useState } from 'react'
import { getWsUrl } from '../lib/api'

interface UseTripSyncOptions {
  tripId: string
  user: UserPublic
  activeTab: string
  setTrip: React.Dispatch<React.SetStateAction<TripDetailDTO | null>>
  onNotify: (message: string) => void
}

function applyWsEvent(prev: TripDetailDTO, msg: WsServerEvent): TripDetailDTO {
  switch (msg.type) {
    case 'trip_updated':
      return { ...prev, ...msg.trip }
    case 'item_created':
      if (prev.items.some(i => i.id === msg.item.id))
        return prev
      return { ...prev, items: [...prev.items, msg.item] }
    case 'item_updated':
      return { ...prev, items: prev.items.map(i => (i.id === msg.item.id ? msg.item : i)) }
    case 'item_deleted':
      return { ...prev, items: prev.items.filter(i => i.id !== msg.itemId) }
    case 'items_reordered': {
      const map = new Map(msg.items.map(x => [x.id, x]))
      return {
        ...prev,
        items: prev.items.map((it) => {
          const upd = map.get(it.id)
          return upd ? { ...it, dayIndex: upd.dayIndex, sortOrder: upd.sortOrder } : it
        }),
      }
    }
    case 'expense_created':
      if (prev.expenses.some(e => e.id === msg.expense.id))
        return prev
      return { ...prev, expenses: [msg.expense, ...prev.expenses] }
    case 'expense_deleted':
      return { ...prev, expenses: prev.expenses.filter(e => e.id !== msg.expenseId) }
    case 'checklist_created':
      if (prev.checklists.some(c => c.id === msg.item.id))
        return prev
      return { ...prev, checklists: [msg.item, ...prev.checklists] }
    case 'checklist_updated':
      return { ...prev, checklists: prev.checklists.map(c => (c.id === msg.item.id ? msg.item : c)) }
    case 'checklist_deleted':
      return { ...prev, checklists: prev.checklists.filter(c => c.id !== msg.itemId) }
    case 'member_joined':
      if (prev.members.some(m => m.userId === msg.member.userId))
        return prev
      return { ...prev, members: [...prev.members, msg.member] }
    default:
      return prev
  }
}

export function useTripSync({ tripId, user, activeTab, setTrip, onNotify }: UseTripSyncOptions) {
  const [connected, setConnected] = useState(false)
  const [presence, setPresence] = useState<PresenceUser[]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const onNotifyRef = useRef(onNotify)
  onNotifyRef.current = onNotify

  useEffect(() => {
    let closedByUser = false
    let reconnectTimer: number | null = null
    let pingTimer: number | null = null

    function connect() {
      const ws = new WebSocket(getWsUrl(tripId))
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN)
            ws.send(JSON.stringify({ type: 'ping' }))
        }, 25000)
      }

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WsServerEvent
          if (msg.type === 'presence') {
            setPresence(msg.users)
            return
          }
          if (msg.type === 'pong')
            return

          setTrip(prev => (prev ? applyWsEvent(prev, msg) : prev))

          if ('actorName' in msg && msg.actorName && msg.actorName !== user.name)
            onNotifyRef.current(`${msg.actorName} 更新了行程`)
          if (msg.type === 'member_joined' && msg.member.userId !== user.id)
            onNotifyRef.current(`${msg.member.user.name} 加入了协作`)
        }
        catch {
          // ignore malformed messages
        }
      }

      ws.onclose = () => {
        setConnected(false)
        if (pingTimer)
          window.clearInterval(pingTimer)
        if (!closedByUser)
          reconnectTimer = window.setTimeout(connect, 2500)
      }
    }

    connect()
    return () => {
      closedByUser = true
      if (reconnectTimer)
        window.clearTimeout(reconnectTimer)
      if (pingTimer)
        window.clearInterval(pingTimer)
      wsRef.current?.close()
    }
  }, [tripId, user.id, user.name, setTrip])

  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN)
      wsRef.current.send(JSON.stringify({ type: 'tab', tab: activeTab }))
  }, [activeTab])

  return { connected, presence }
}
