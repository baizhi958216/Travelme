import type { PresenceUser, WsServerEvent } from '@travelme/shared'
import type { WSContext } from 'hono/ws'

interface RoomClient {
  ws: WSContext
  userId: string
  name: string
  avatarColor: string
  avatarUrl?: string
  activeTab: string
}

class CollaborationHub {
  private rooms = new Map<string, Set<RoomClient>>()

  join(tripId: string, client: RoomClient): void {
    let room = this.rooms.get(tripId)
    if (!room) {
      room = new Set()
      this.rooms.set(tripId, room)
    }
    room.add(client)
    this.broadcastPresence(tripId)
  }

  leave(tripId: string, client: RoomClient): void {
    const room = this.rooms.get(tripId)
    if (!room)
      return
    room.delete(client)
    if (room.size === 0)
      this.rooms.delete(tripId)
    else
      this.broadcastPresence(tripId)
  }

  updateTab(tripId: string, client: RoomClient, activeTab: string): void {
    client.activeTab = activeTab
    this.broadcastPresence(tripId)
  }

  broadcast(tripId: string, event: WsServerEvent, excludeUserId?: string): void {
    const room = this.rooms.get(tripId)
    if (!room)
      return
    const payload = JSON.stringify(event)
    for (const client of room) {
      if (excludeUserId && client.userId === excludeUserId)
        continue
      try {
        client.ws.send(payload)
      }
      catch {
        // ignore closed sockets; onClose cleans them up
      }
    }
  }

  private broadcastPresence(tripId: string): void {
    const room = this.rooms.get(tripId)
    if (!room)
      return
    const unique = new Map<string, PresenceUser>()
    for (const c of room) {
      unique.set(c.userId, {
        userId: c.userId,
        name: c.name,
        avatarColor: c.avatarColor,
        avatarUrl: c.avatarUrl || '',
        activeTab: c.activeTab,
      })
    }
    this.broadcast(tripId, {
      type: 'presence',
      users: Array.from(unique.values()),
    })
  }
}

export const collabHub = new CollaborationHub()
export type { RoomClient }
