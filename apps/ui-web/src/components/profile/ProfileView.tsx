import type { TripDTO, UserPublic } from '@travelme/shared'
import { api } from '@travelme/client-core'
import { getTripDayCount } from '@travelme/shared'
import {
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  Compass,
  Globe2,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getTripCountdownText } from '../../lib/constants'
import { useFeedback } from '../ui/Feedback'
import { ImageCropModal } from '../ui/ImageCropModal'
import { AppPopconfirm } from '../ui/Popover'
import { UserAvatar } from '../ui/UserAvatar'

interface ProfileViewProps {
  user: UserPublic
  trips: TripDTO[]
  onUpdateUser: (next: UserPublic) => void
  onSelectTrip: (tripId: string) => void
  onLogout: () => void
}

const AVATAR_SWATCHES = [
  { color: '#141518', label: '炭黑' },
  { color: '#0EA5E9', label: '晴空' },
  { color: '#1D4E5F', label: '深海' },
  { color: '#0F766E', label: '松石' },
  { color: '#B45309', label: '琥珀' },
  { color: '#BE123C', label: '绯红' },
  { color: '#4338CA', label: '靛蓝' },
  { color: '#6D28D9', label: '暮紫' },
]

export function ProfileView({
  user,
  trips,
  onUpdateUser,
  onSelectTrip,
  onLogout,
}: ProfileViewProps) {
  const { message } = useFeedback()
  const [name, setName] = useState(user.name)
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || '#0EA5E9')
  const [saving, setSaving] = useState(false)
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setName(user.name)
    setAvatarColor(user.avatarColor || '#0EA5E9')
  }, [user.name, user.avatarColor])

  function handleSelectAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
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
    setPendingAvatarFile(file)
  }

  async function handleConfirmAvatarCrop(dataUrl: string) {
    setUploadingAvatar(true)
    try {
      const uploaded = await api.uploadMedia(dataUrl)
      const res = await api.updateProfile({ avatarUrl: uploaded.url })
      onUpdateUser(res.user)
      setPendingAvatarFile(null)
      message.success('头像已更新')
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '头像上传失败')
    }
    finally {
      setUploadingAvatar(false)
    }
  }

  async function handleRemoveAvatar() {
    setUploadingAvatar(true)
    try {
      const res = await api.updateProfile({ avatarUrl: '' })
      onUpdateUser(res.user)
      message.success('已恢复默认文字头像')
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '操作失败')
    }
    finally {
      setUploadingAvatar(false)
    }
  }

  const stats = useMemo(() => {
    const totalDays = trips.reduce((sum, t) => sum + getTripDayCount(t.startDate, t.endDate), 0)
    const uniqueDestinations = new Set(trips.map(t => t.destination.trim()).filter(Boolean))
    const upcomingCount = trips.filter(t => getTripCountdownText(t.startDate, t.endDate).tone === 'upcoming').length
    const internationalCount = trips.filter(t => t.scope === 'international').length
    return {
      totalTrips: trips.length,
      totalDays,
      destinationCount: uniqueDestinations.size,
      upcomingCount,
      internationalCount,
    }
  }, [trips])

  const isDirty = name.trim() !== user.name || avatarColor.toLowerCase() !== (user.avatarColor || '').toLowerCase()

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      message.warning('请输入昵称')
      return
    }
    setSaving(true)
    try {
      const res = await api.updateProfile({ name: trimmed, avatarColor })
      onUpdateUser(res.user)
      message.success('个人资料已更新')
    }
    catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败')
    }
    finally {
      setSaving(false)
    }
  }

  function handleClearCache() {
    let removed = 0
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key && key.startsWith('travelme_cache_')) {
        localStorage.removeItem(key)
        removed += 1
      }
    }
    message.success(removed > 0 ? `已清理 ${removed} 项本地离线缓存` : '当前没有可清理的离线缓存')
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Editorial Profile Hero Card */}
      <section className="d-card p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4 sm:gap-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSelectAvatarFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              title="点击上传并裁剪头像"
              aria-label="点击上传并裁剪头像"
              className="group relative shrink-0 cursor-pointer border-0 rounded-full bg-transparent p-0 disabled:cursor-wait"
            >
              <UserAvatar
                name={name.trim() || user.name}
                avatarColor={avatarColor}
                avatarUrl={user.avatarUrl}
                className="h-20 w-20 text-2xl shadow-[0_12px_28px_-10px_rgba(20,21,24,0.35)] ring-4 ring-canvas transition-all group-hover:brightness-90"
              />
              <span className="absolute bottom-0 right-0 h-7 w-7 flex items-center justify-center rounded-full bg-obsidian text-white shadow-md ring-2 ring-surface transition-transform group-hover:scale-108">
                <Camera className="h-3.5 w-3.5" />
              </span>
            </button>

            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-skyaccent-soft px-2.5 py-0.5 text-[11px] text-skyaccent font-semibold">
                <ShieldCheck className="h-3 w-3" />
                <span>TravelMe 旅伴</span>
              </div>
              <h2 className="m-0 mt-1.5 truncate text-2xl text-ink font-bold tracking-[-0.02em] sm:text-[28px]">
                {name.trim() || user.name}
              </h2>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <Mail className="h-3.5 w-3.5 shrink-0 text-subtle" />
                <span className="truncate">{user.email}</span>
              </div>
            </div>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <AppPopconfirm
              title="确认退出当前账号？"
              okText="退出登录"
              cancelText="取消"
              danger
              onConfirm={onLogout}
            >
              <button type="button" className="h-10 d-btn-white px-4 text-xs text-muted hover:text-[#DC2626]">
                <LogOut className="h-3.5 w-3.5" />
                <span>退出登录</span>
              </button>
            </AppPopconfirm>
          </div>
        </div>

        {/* Travel Footprint Stats Strip */}
        <div className="grid grid-cols-2 mt-6 gap-3 rounded-2xl bg-canvas/85 p-4 tabular-nums sm:grid-cols-4">
          <div>
            <div className="flex items-center gap-1 text-[11px] text-subtle font-medium">
              <Compass className="h-3 w-3" />
              <span>累计行程</span>
            </div>
            <div className="mt-1 text-xl text-ink font-bold tracking-[-0.015em] tabular-nums">
              {stats.totalTrips}
              <span className="ml-0.5 text-xs text-muted font-normal font-sans">段</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1 text-[11px] text-subtle font-medium">
              <Calendar className="h-3 w-3" />
              <span>规划天数</span>
            </div>
            <div className="mt-1 text-xl text-ink font-bold tracking-[-0.015em] tabular-nums">
              {stats.totalDays}
              <span className="ml-0.5 text-xs text-muted font-normal font-sans">天</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1 text-[11px] text-subtle font-medium">
              <MapPin className="h-3 w-3" />
              <span>足迹城市</span>
            </div>
            <div className="mt-1 text-xl text-ink font-bold tracking-[-0.015em] tabular-nums">
              {stats.destinationCount}
              <span className="ml-0.5 text-xs text-muted font-normal font-sans">处</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1 text-[11px] text-subtle font-medium">
              <Globe2 className="h-3 w-3" />
              <span>即将出发</span>
            </div>
            <div className="mt-1 text-xl text-ink font-bold tracking-[-0.015em] tabular-nums">
              {stats.upcomingCount}
              <span className="ml-0.5 text-xs text-muted font-normal font-sans">段</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column Settings & Footprint */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Edit Profile Card */}
        <form onSubmit={handleSave} className="flex flex-col justify-between d-card p-6 lg:col-span-7">
          <div>
            <h3 className="m-0 text-lg text-ink font-semibold tracking-[-0.015em]">基本资料</h3>
            <p className="mb-0 mt-1 text-xs text-muted">
              你的昵称与头像配色会实时展示在多人协作行程与账本分摊中。
            </p>

            <div className="mt-5 flex flex-col gap-4">
              <div>
                <label htmlFor="profile-name" className="mb-1.5 block text-xs text-muted font-medium">
                  显示昵称
                </label>
                <input
                  id="profile-name"
                  type="text"
                  maxLength={32}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="输入你的昵称"
                  className="h-11 w-full appearance-none border border-border rounded-2xl border-solid bg-canvas/55 px-4 text-sm text-ink font-medium outline-none transition focus:border-ink/40 focus:bg-surface"
                />
              </div>

              <div>
                <div className="mb-1.5 block text-xs text-muted font-medium">登录邮箱</div>
                <div className="h-11 flex items-center rounded-2xl bg-canvas/75 px-4 text-sm text-muted">
                  {user.email}
                </div>
              </div>

              <div>
                <div className="mb-2 block text-xs text-muted font-medium">自定义头像</div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 d-btn-white px-4 text-xs font-semibold ring-1 ring-border"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingAvatar ? '正在上传...' : '上传本地图片'}</span>
                  </button>
                  {user.avatarUrl && (
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={handleRemoveAvatar}
                      className="h-9 d-btn-white px-3.5 text-xs text-muted ring-1 ring-border hover:text-[#DC2626]"
                    >
                      恢复默认文字头像
                    </button>
                  )}
                  <span className="text-[11px] text-subtle">支持 JPG / PNG / WebP，上传后可拖动裁剪</span>
                </div>
              </div>

              <div>
                <div className="mb-2 block text-xs text-muted font-medium">默认头像主题色</div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {AVATAR_SWATCHES.map((swatch) => {
                    const selected = avatarColor.toLowerCase() === swatch.color.toLowerCase()
                    return (
                      <button
                        key={swatch.color}
                        type="button"
                        title={swatch.label}
                        aria-label={`选择${swatch.label}`}
                        onClick={() => setAvatarColor(swatch.color)}
                        style={{ backgroundColor: swatch.color }}
                        className={`h-9 w-9 flex cursor-pointer items-center justify-center border-0 rounded-full text-white transition-transform hover:scale-106 ${
                          selected ? 'ring-2 ring-offset-2 ring-obsidian scale-105' : ''
                        }`}
                      >
                        {selected && <Check className="tm-pop h-4 w-4 stroke-[2.5]" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-border/70 pt-4">
            <span className="text-xs text-subtle">
              {isDirty ? '有未保存的资料变更' : '资料已是最新状态'}
            </span>
            <button
              type="submit"
              disabled={!isDirty || saving}
              className="h-10 d-btn-black px-5 text-xs font-semibold"
            >
              {saving ? '正在保存...' : '保存修改'}
            </button>
          </div>
        </form>

        {/* Right: Travel Footprint & Account Actions */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <section className="d-card p-6">
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="m-0 text-lg text-ink font-semibold tracking-[-0.015em]">旅行足迹</h3>
              <span className="text-xs text-subtle tabular-nums">
                {stats.internationalCount > 0 ? `含 ${stats.internationalCount} 段出境` : '最近规划'}
              </span>
            </div>

            {trips.length === 0
              ? (
                  <p className="m-0 text-xs text-muted leading-relaxed">
                    还没有规划过的行程，回到行程页开启你的第一段旅程吧。
                  </p>
                )
              : (
                  <div className="flex flex-col gap-2">
                    {trips.slice(0, 4).map(trip => (
                      <button
                        key={trip.id}
                        type="button"
                        onClick={() => onSelectTrip(trip.id)}
                        className="group w-full flex cursor-pointer items-center justify-between gap-3 border-0 rounded-2xl bg-canvas/75 px-3.5 py-2.5 text-left transition hover:bg-soft"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm text-ink font-semibold">{trip.title}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted tabular-nums">
                            <MapPin className="h-3 w-3 shrink-0 text-subtle" />
                            <span className="truncate">{trip.destination}</span>
                            <span>·</span>
                            <span>{trip.startDate.slice(5)}</span>
                          </div>
                        </div>
                        <span className="shadow-xs h-7 w-7 flex shrink-0 items-center justify-center rounded-full bg-surface text-muted transition group-hover:bg-obsidian group-hover:text-white">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
          </section>

          <section className="d-card p-6">
            <h3 className="m-0 text-lg text-ink font-semibold tracking-[-0.015em]">数据与账号</h3>
            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleClearCache}
                className="w-full flex cursor-pointer items-center justify-between border-0 rounded-2xl bg-canvas/75 px-4 py-3 text-left transition hover:bg-soft"
              >
                <div className="flex items-center gap-2.5">
                  <span className="shadow-xs h-8 w-8 flex items-center justify-center rounded-full bg-surface text-ink">
                    <RefreshCw className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-xs text-ink font-semibold">清理本地离线缓存</div>
                    <div className="text-[11px] text-subtle">不影响云端已同步的行程数据</div>
                  </div>
                </div>
                <Trash2 className="h-3.5 w-3.5 text-subtle" />
              </button>

              <AppPopconfirm
                title="确认退出当前账号？"
                okText="退出登录"
                cancelText="取消"
                danger
                onConfirm={onLogout}
              >
                <button
                  type="button"
                  className="w-full flex cursor-pointer items-center justify-between border-0 rounded-2xl bg-canvas/75 px-4 py-3 text-left transition sm:hidden hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="shadow-xs h-8 w-8 flex items-center justify-center rounded-full bg-surface text-ink">
                      <LogOut className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-xs font-semibold">退出当前账号</div>
                  </div>
                </button>
              </AppPopconfirm>
            </div>
          </section>
        </div>
      </div>

      {pendingAvatarFile && (
        <ImageCropModal
          title="裁剪头像"
          subtitle="拖动调整头像位置，滑动缩放至合适构图"
          file={pendingAvatarFile}
          aspect={1}
          shape="circle"
          outputWidth={256}
          outputHeight={256}
          confirmText="保存头像"
          submitting={uploadingAvatar}
          onCancel={() => setPendingAvatarFile(null)}
          onConfirm={handleConfirmAvatarCrop}
        />
      )}
    </div>
  )
}
