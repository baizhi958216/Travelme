import type { TripInvitePreviewDTO } from '@travelme/shared'
import { Calendar, Globe2, Loader2, MapPin, Search, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useDestinationPhoto } from '../../hooks/useDestinationPhoto'
import { api, resolveMediaUrl } from '../../lib/api'
import { COVER_THEMES, getTripCountdownText } from '../../lib/constants'
import { SheetModal } from '../ui/SheetModal'
import { UserAvatar } from '../ui/UserAvatar'

interface JoinTripModalProps {
  initialCode?: string
  isAuthenticated?: boolean
  onClose: () => void
  onJoined: (tripId: string) => void
  onRequestLogin?: (inviteCode: string) => void
}

function InvitePreviewCard({ preview }: { preview: TripInvitePreviewDTO }) {
  const autoPhoto = useDestinationPhoto(preview.coverUrl ? '' : preview.destination)
  const resolvedCover = resolveMediaUrl(preview.coverUrl) || autoPhoto
  const [coverFailed, setCoverFailed] = useState(false)
  const theme = COVER_THEMES[preview.coverTheme] ?? COVER_THEMES.sky
  const countdown = getTripCountdownText(preview.startDate, preview.endDate)

  useEffect(() => {
    setCoverFailed(false)
  }, [resolvedCover])

  const hasCover = Boolean(resolvedCover && !coverFailed)
  const dateLabel = `${preview.startDate.replace(/-/g, '.')} – ${preview.endDate.slice(5).replace(/-/g, '.')}`

  return (
    <div className="flex flex-col gap-4">
      {/* Editorial Hero Photo Card */}
      <div
        className="relative h-48 flex flex-col justify-between overflow-hidden rounded-[22px] text-white shadow-[0_14px_32px_-16px_rgba(20,21,24,0.32)]"
        style={{ background: theme.gradient }}
      >
        {hasCover
          ? (
              <img
                src={resolvedCover}
                alt={preview.destination}
                onError={() => setCoverFailed(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )
          : (
              <div className="pointer-events-none absolute inset-0 flex select-none items-center justify-end overflow-hidden pr-5">
                <span className="text-[76px] text-white/[0.08] font-bold tracking-widest font-mono">
                  {preview.countryCode || 'TR'}
                </span>
              </div>
            )}
        <div
          className="absolute inset-0"
          style={{
            background: hasCover
              ? 'linear-gradient(180deg, rgba(20,21,24,0.32) 0%, rgba(20,21,24,0.08) 42%, rgba(20,21,24,0.78) 100%)'
              : 'linear-gradient(180deg, rgba(20,21,24,0.08) 0%, rgba(20,21,24,0.42) 100%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between px-4 pt-3.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/32 px-2.5 py-1 text-[11px] text-white/95 font-medium backdrop-blur-md">
            {preview.scope === 'international'
              ? <Globe2 className="h-3 w-3" />
              : <MapPin className="h-3 w-3" />}
            <span>{preview.destination}</span>
          </span>
          <span className="rounded-full bg-white/88 px-2.5 py-0.5 text-[11px] text-ink font-semibold backdrop-blur-md">
            {countdown.text}
          </span>
        </div>

        <div className="relative z-10 px-4 pb-4">
          <h3 className="m-0 text-xl font-bold leading-snug tracking-[-0.02em]">
            {preview.title}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-white/90 font-medium tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2.5 py-0.5 backdrop-blur-md">
              <Calendar className="h-3 w-3" />
              {dateLabel}
              {' · '}
              {preview.totalDays}
              天
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2.5 py-0.5 backdrop-blur-md">
              {preview.itemCount > 0 ? `${preview.itemCount} 项计划` : '规划中'}
            </span>
          </div>
        </div>
      </div>

      {/* Host & Companions */}
      <div className="flex items-center justify-between gap-3 rounded-[18px] bg-canvas px-4 py-3">
        <div className="min-w-0 flex items-center gap-2.5">
          {preview.host && (
            <UserAvatar
              name={preview.host.name}
              avatarColor={preview.host.avatarColor}
              avatarUrl={preview.host.avatarUrl}
              className="h-9 w-9 text-xs shadow-sm"
            />
          )}
          <div className="min-w-0">
            <div className="truncate text-sm text-ink font-semibold">
              {preview.host?.name || '旅行发起人'}
            </div>
            <div className="text-[11px] text-muted">
              邀请你一起加入这段行程
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex -space-x-2">
            {preview.memberPreviews.slice(0, 4).map(m => (
              <UserAvatar
                key={m.id}
                name={m.name}
                avatarColor={m.avatarColor}
                avatarUrl={m.avatarUrl}
                className="h-6.5 w-6.5 text-[10px] ring-2 ring-canvas"
              />
            ))}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted font-medium tabular-nums">
            <Users className="h-3 w-3" />
            {preview.memberCount}
          </span>
        </div>
      </div>

      {/* Description / Notes */}
      {preview.notes.trim() && (
        <div className="rounded-[16px] bg-canvas/70 px-4 py-3 text-xs text-muted leading-relaxed">
          {preview.notes.trim()}
        </div>
      )}

      {/* Plan Highlights */}
      {preview.highlights.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="text-[11px] text-subtle font-semibold tracking-wide">
            行程计划亮点
          </div>
          <div className="flex flex-col gap-1.5">
            {preview.highlights.map(item => (
              <div
                key={`${item.dayIndex}-${item.category}-${item.title}`}
                className="flex items-center gap-2.5 rounded-[14px] bg-canvas px-3 py-2 text-xs text-ink"
              >
                <span className="shrink-0 rounded-md bg-obsidian px-1.5 py-0.5 text-[10px] text-white font-semibold font-mono">
                  D
                  {item.dayIndex + 1}
                </span>
                <span className="truncate font-medium">{item.title}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Invite Code badge */}
      <div className="flex items-center justify-between border border-border/80 rounded-[14px] bg-surface px-3.5 py-2 text-[11px]">
        <span className="text-muted">邀请码</span>
        <span className="text-xs text-ink font-bold tracking-[0.16em] font-mono">
          {preview.inviteCode}
        </span>
      </div>
    </div>
  )
}

export function JoinTripModal({
  initialCode = '',
  isAuthenticated = true,
  onClose,
  onJoined,
  onRequestLogin,
}: JoinTripModalProps) {
  const [code, setCode] = useState(initialCode.trim().toUpperCase())
  const [preview, setPreview] = useState<TripInvitePreviewDTO | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fetchPreview = useCallback(async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase()
    if (clean.length < 4) {
      setError('请输入有效的行程邀请码')
      return
    }
    setError('')
    setLoadingPreview(true)
    try {
      const res = await api.getTripInvitePreview(clean)
      setPreview(res.preview)
      setCode(res.preview.inviteCode)
    }
    catch (err) {
      setPreview(null)
      setError(err instanceof Error ? err.message : '未找到该邀请码对应的行程')
    }
    finally {
      setLoadingPreview(false)
    }
  }, [])

  useEffect(() => {
    if (initialCode.trim())
      fetchPreview(initialCode)
  }, [initialCode, fetchPreview])

  async function handleJoin() {
    if (!preview) {
      await fetchPreview(code)
      return
    }
    if (!isAuthenticated) {
      onRequestLogin?.(preview.inviteCode)
      return
    }
    if (preview.isMember) {
      onJoined(preview.tripId)
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const res = await api.joinTrip(preview.inviteCode)
      onJoined(res.trip.id)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '加入失败')
    }
    finally {
      setSubmitting(false)
    }
  }

  const modalTitle = preview ? '收到行程邀请' : '加入同行行程'
  const modalSubtitle = preview
    ? (isAuthenticated ? '确认行程信息后即可一起编辑路书与分摊账单' : '登录后即可加入，与伙伴实时协作规划')
    : '输入朋友分享的邀请码，查看行程详情并加入'

  return (
    <SheetModal
      title={modalTitle}
      subtitle={modalSubtitle}
      onClose={onClose}
      maxWidth={preview ? 440 : 400}
      footer={(
        <div className="flex items-center justify-between gap-2">
          {preview && !initialCode
            ? (
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null)
                    setError('')
                  }}
                  className="h-10 d-btn-white px-4 text-xs"
                >
                  换个邀请码
                </button>
              )
            : (
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 d-btn-white px-4 text-xs"
                >
                  {preview ? '暂不加入' : '取消'}
                </button>
              )}

          {preview
            ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleJoin}
                  className="h-10 d-btn-black flex-1 px-5 text-xs font-semibold"
                >
                  {submitting
                    ? '正在加入...'
                    : !isAuthenticated
                        ? '登录后加入行程'
                        : preview.isMember
                          ? '进入行程'
                          : '接受邀请，加入行程'}
                </button>
              )
            : (
                <button
                  type="button"
                  disabled={loadingPreview || !code.trim()}
                  onClick={() => fetchPreview(code)}
                  className="h-10 d-btn-black flex-1 px-5 text-xs font-semibold"
                >
                  {loadingPreview
                    ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>正在查找...</span>
                        </>
                      )
                    : (
                        <>
                          <Search className="h-3.5 w-3.5" />
                          <span>查看行程</span>
                        </>
                      )}
                </button>
              )}
        </div>
      )}
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="border border-[#FECACA] rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        {loadingPreview
          ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-muted">
                <Loader2 className="h-6 w-6 animate-spin text-ink" />
                <span className="text-xs font-medium">正在加载行程邀请信息...</span>
              </div>
            )
          : preview
            ? (
                <InvitePreviewCard preview={preview} />
              )
            : (
                <div>
                  <label className="mb-1.5 block text-xs text-ink font-medium">行程邀请码</label>
                  <input
                    type="text"
                    autoFocus
                    value={code}
                    onChange={e => setCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter')
                        fetchPreview(code)
                    }}
                    placeholder="例如：9A8982D9"
                    className="h-11 w-full border border-border rounded-xl border-solid bg-surface px-3.5 text-base text-ink font-bold tracking-[0.2em] font-mono uppercase outline-none transition focus:border-ink placeholder:text-subtle/70 placeholder:font-normal placeholder:tracking-normal"
                  />
                  <p className="mb-0 mt-2 text-[11px] text-subtle">
                    也可以直接用相机或微信扫描对方分享的邀请海报二维码
                  </p>
                </div>
              )}
      </div>
    </SheetModal>
  )
}
