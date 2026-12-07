import type { PresenceUser, TripDetailDTO, UserPublic } from '@travelme/shared'
import { Check, Copy, Link2, Trash2 } from 'lucide-react'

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
      {/* Soft Sky-Gradient Invite Banner (Exact Shot 2 Refer a Friend Card!) */}
      <div
        className="flex flex-col justify-between gap-5 rounded-[22px] p-6 shadow-[0_2px_16px_rgba(17,17,17,0.04)] sm:flex-row sm:items-center"
        style={{
          background: 'linear-gradient(135deg, #FFFFFF 0%, #F4F8FF 52%, #CFE2FF 100%)',
        }}
      >
        <div>
          <div className="text-xs text-muted font-semibold">邀请同行伙伴</div>
          <div className="mt-1 text-2xl text-ink font-bold tracking-[0.2em] font-mono sm:text-3xl">
            {trip.inviteCode}
          </div>
          <p className="mb-0 mt-1.5 text-xs text-muted">
            把邀请码或链接发给朋友，加入后即可实时共同编辑路书与分摊账单。
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center self-start gap-2.5 sm:self-center">
          <button
            type="button"
            onClick={() => onCopy(trip.inviteCode, '邀请码')}
            className="h-10 d-btn-white px-4 text-xs"
          >
            {copiedText === '邀请码' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedText === '邀请码' ? '已复制' : '复制邀请码'}</span>
          </button>
          <button
            type="button"
            onClick={() => onCopy(shareUrl, '邀请链接')}
            className="h-10 d-btn-black px-4.5 text-xs"
          >
            {copiedText === '邀请链接' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            <span>{copiedText === '邀请链接' ? '已复制链接' : '复制邀请链接'}</span>
          </button>
        </div>
      </div>

      {/* Companion List */}
      <div className="d-card p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="m-0 text-sm text-ink font-bold">同行伙伴</h3>
          <span className="text-xs text-muted tabular-nums">
            共
            {' '}
            {trip.members.length}
            {' 人'}
          </span>
        </div>

        <div className="divide-y divide-soft">
          {trip.members.map((m) => {
            const isOnline = presence.some(p => p.userId === m.userId)
            return (
              <div key={m.userId} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <span
                      style={{ backgroundColor: m.user.avatarColor || '#141416' }}
                      className="h-10 w-10 flex items-center justify-center rounded-full text-xs text-white font-bold"
                    >
                      {m.user.name.slice(0, 1).toUpperCase()}
                    </span>
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-[#22C55E] ring-2 ring-surface" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-sm text-ink font-semibold">
                      <span>{m.user.name}</span>
                      {m.userId === user.id && (
                        <span className="rounded-full bg-canvas px-2 py-0.5 text-[10px] text-muted font-semibold">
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
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    m.role === 'owner'
                      ? 'bg-obsidian text-white'
                      : 'bg-canvas text-muted'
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
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onDeleteTrip}
            className="inline-flex cursor-pointer items-center gap-1.5 border-0 rounded-full bg-transparent px-4 py-2 text-xs text-muted font-medium transition hover:bg-soft hover:text-[#DC2626]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>删除此行程</span>
          </button>
        </div>
      )}
    </div>
  )
}
