import type { PresenceUser, TripDetailDTO, UserPublic } from '@travelme/shared'
import { Copy, Handshake, Share2 } from 'lucide-react'

interface CollabTabProps {
  trip: TripDetailDTO
  user: UserPublic
  presence: PresenceUser[]
  copiedText: string
  onCopy: (text: string, label: string) => void
  onDeleteTrip: () => void
}

export function CollabTab({ trip, user, presence, copiedText, onCopy, onDeleteTrip }: CollabTabProps) {
  const shareUrl = `${window.location.origin}/?join=${trip.inviteCode}`

  return (
    <div className="flex flex-col gap-4">
      <div className="card-soft p-5">
        <h3 className="m-0 mb-3.5 inline-flex items-center gap-1.5 text-sm text-ink font-extrabold">
          <Handshake className="h-4 w-4 text-sage-dark" />
          邀请协作
        </h3>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="flex flex-1 items-center justify-between border border-border rounded-2xl bg-cream px-4 py-3">
            <div>
              <div className="text-[10px] text-muted">邀请码</div>
              <div className="text-lg text-sage-dark font-extrabold tracking-widest font-mono">{trip.inviteCode}</div>
            </div>
            <button type="button" onClick={() => onCopy(trip.inviteCode, '邀请码')} className="btn-secondary text-xs !px-3 !py-1.5">
              <Copy className="h-3.5 w-3.5" />
              {copiedText === '邀请码' ? '已复制' : '复制'}
            </button>
          </div>

          <button type="button" onClick={() => onCopy(shareUrl, '邀请链接')} className="btn-primary px-5 py-3">
            <Share2 className="h-4 w-4" />
            复制链接
          </button>
        </div>
      </div>

      <div className="card-soft p-5">
        <h3 className="m-0 mb-3 text-sm text-ink font-extrabold">
          成员（
          {trip.members.length}
          ）
        </h3>
        <div className="flex flex-col gap-2.5">
          {trip.members.map((m) => {
            const isOnline = presence.some(p => p.userId === m.userId)
            return (
              <div key={m.userId} className="flex items-center justify-between border-b border-border/50 py-2 last:border-0">
                <div className="flex items-center gap-3">
                  <div style={{ backgroundColor: m.user.avatarColor }} className="relative h-9 w-9 flex items-center justify-center rounded-full text-sm text-white font-bold">
                    {m.user.name.slice(0, 1).toUpperCase()}
                    {isOnline && <span className="absolute h-2.5 w-2.5 border-2 border-white rounded-full bg-[#4ADE80] -bottom-0.5 -right-0.5" />}
                  </div>
                  <div>
                    <div className="text-sm text-ink font-bold">
                      {m.user.name}
                      {m.userId === user.id ? '（我）' : ''}
                    </div>
                    <div className="text-[11px] text-muted">{m.user.email}</div>
                  </div>
                </div>
                <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] text-muted font-bold">
                  {m.role === 'owner' ? '创建者' : '协作者'}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {trip.role === 'owner' && (
        <div className="flex items-center justify-end">
          <button type="button" onClick={onDeleteTrip} className="cursor-pointer border-0 rounded-full bg-sakura-soft px-4 py-2 text-xs text-sakura-dark font-bold">
            删除行程
          </button>
        </div>
      )}
    </div>
  )
}
