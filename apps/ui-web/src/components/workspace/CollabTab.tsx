import type { PresenceUser, TripDetailDTO, UserPublic } from '@travelme/shared'
import { getShareUrl } from '@travelme/client-core'
import { Check, Copy, Link2, QrCode, Trash2 } from 'lucide-react'
import { UserAvatar } from '../ui/UserAvatar'

interface CollabTabProps {
  trip: TripDetailDTO
  user: UserPublic
  presence: PresenceUser[]
  copiedText: string
  onCopy: (text: string, label: string) => void
  onOpenShare: () => void
  onDeleteTrip: () => void
}

export function CollabTab({ trip, user, presence, copiedText, onCopy, onOpenShare, onDeleteTrip }: CollabTabProps) {
  const shareUrl = getShareUrl(trip.inviteCode)

  return (
    <div className="flex flex-col gap-5">
      {/* Clean Bordered Invite Panel (no cliché blue gradient) */}
      <div className="flex flex-col justify-between gap-4 d-card p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="text-xs text-muted font-medium">邀请同行伙伴</div>
          <div className="mt-1 text-2xl text-ink font-bold tracking-[0.18em] font-mono">
            {trip.inviteCode}
          </div>
          <p className="mb-0 mt-1.5 text-xs text-muted">
            生成带二维码与邀请码的行程海报，或直接复制链接与邀请码发送给朋友。
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center self-start gap-2 sm:self-center">
          <button
            type="button"
            onClick={() => onCopy(trip.inviteCode, '邀请码')}
            className="h-9.5 d-btn-white px-3.5 text-xs"
          >
            {copiedText === '邀请码' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedText === '邀请码' ? '已复制' : '复制邀请码'}</span>
          </button>
          <button
            type="button"
            onClick={() => onCopy(shareUrl, '邀请链接')}
            className="h-9.5 d-btn-white px-3.5 text-xs"
          >
            {copiedText === '邀请链接' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            <span>{copiedText === '邀请链接' ? '已复制链接' : '复制链接'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            className="h-9.5 d-btn-black px-4 text-xs font-semibold"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>生成邀请海报</span>
          </button>
        </div>
      </div>

      {/* Companion List */}
      <div className="d-card p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="m-0 text-sm text-ink font-semibold">同行伙伴</h3>
          <span className="text-xs text-muted tabular-nums">
            共
            {' '}
            {trip.members.length}
            {' 人'}
          </span>
        </div>

        <div className="divide-y divide-border">
          {trip.members.map((m) => {
            const isOnline = presence.some(p => p.userId === m.userId)
            return (
              <div key={m.userId} className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <UserAvatar
                      name={m.user.name}
                      avatarColor={m.user.avatarColor || '#18181B'}
                      avatarUrl={m.user.avatarUrl}
                      className="h-9 w-9 text-xs"
                    />
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#16A34A] ring-2 ring-surface" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-sm text-ink font-medium">
                      <span>{m.user.name}</span>
                      {m.userId === user.id && (
                        <span className="border border-border rounded bg-canvas px-1.5 py-0.2 text-[10px] text-muted font-medium">
                          我
                        </span>
                      )}
                      {isOnline && (
                        <span className="text-[11px] text-[#16A34A] font-medium">在线</span>
                      )}
                    </div>
                    <div className="text-xs text-muted">{m.user.email}</div>
                  </div>
                </div>

                <span
                  className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium ${
                    m.role === 'owner'
                      ? 'bg-obsidian text-white'
                      : 'border border-border bg-canvas text-muted'
                  }`}
                >
                  {m.role === 'owner' ? '发起人' : '同行伙伴'}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {trip.role === 'owner' && (
        <div className="flex justify-start pt-1">
          <button
            type="button"
            onClick={onDeleteTrip}
            className="inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-lg bg-transparent px-3 py-1.5 text-xs text-muted font-medium transition hover:bg-soft hover:text-[#DC2626]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>删除此行程</span>
          </button>
        </div>
      )}
    </div>
  )
}
