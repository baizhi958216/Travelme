import type { TripDTO, TripScope } from '@travelme/shared'
import { CURRENCIES } from '@travelme/shared'
import dayjs from 'dayjs'
import { Loader2, RotateCcw, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDestinationPhoto } from '../../hooks/useDestinationPhoto'
import { api, resolveMediaUrl } from '../../lib/api'
import { COVER_THEMES } from '../../lib/constants'
import { AppSelect } from '../ui/Controls'
import { ImageCropModal } from '../ui/ImageCropModal'
import { SheetModal } from '../ui/SheetModal'

interface EditTripModalProps {
  trip: TripDTO
  onClose: () => void
  onUpdated: (trip: TripDTO) => void
}

export function EditTripModal({ trip, onClose, onUpdated }: EditTripModalProps) {
  const [title, setTitle] = useState(trip.title)
  const [destination, setDestination] = useState(trip.destination)
  const [scope, setScope] = useState<TripScope>(trip.scope)
  const [countryCode, setCountryCode] = useState(trip.countryCode)
  const [startDate, setStartDate] = useState(trip.startDate)
  const [endDate, setEndDate] = useState(trip.endDate)
  const [baseCurrency, setBaseCurrency] = useState(trip.baseCurrency)
  const [timezone, setTimezone] = useState(trip.timezone)
  const [coverTheme, setCoverTheme] = useState(trip.coverTheme || 'sky')
  const [coverUrl, setCoverUrl] = useState(trip.coverUrl || '')
  const [coverPreviewFailed, setCoverPreviewFailed] = useState(false)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [notes, setNotes] = useState(trip.notes || '')
  const [inferring, setInferring] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inferTimerRef = useRef<number | null>(null)
  const inferSeqRef = useRef(0)
  const coverFileInputRef = useRef<HTMLInputElement | null>(null)

  const autoPhoto = useDestinationPhoto(coverUrl.trim() ? '' : destination || trip.destination)
  const displayCoverUrl = resolveMediaUrl(coverUrl.trim()) || autoPhoto
  const activeTheme = COVER_THEMES[coverTheme] ?? COVER_THEMES.sky

  useEffect(() => {
    setCoverPreviewFailed(false)
  }, [displayCoverUrl])

  const tripDays = Math.max(1, dayjs(endDate).startOf('day').diff(dayjs(startDate).startOf('day'), 'day') + 1)

  useEffect(() => {
    return () => {
      if (inferTimerRef.current)
        window.clearTimeout(inferTimerRef.current)
    }
  }, [])

  function handleDestinationChange(val: string) {
    setDestination(val)
    if (inferTimerRef.current)
      window.clearTimeout(inferTimerRef.current)
    const trimmed = val.trim()
    if (trimmed.length < 2 || trimmed === trip.destination) {
      setInferring(false)
      return
    }
    const seq = ++inferSeqRef.current
    setInferring(true)
    inferTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await api.getDestinationMeta(trimmed)
        if (seq !== inferSeqRef.current)
          return
        if (res.meta) {
          setScope(res.meta.scope)
          setCountryCode(res.meta.countryCode)
          setBaseCurrency(res.meta.baseCurrency)
          setTimezone(res.meta.timezone)
        }
      }
      catch {
        // ignore network lookup errors
      }
      finally {
        if (seq === inferSeqRef.current)
          setInferring(false)
      }
    }, 520)
  }

  function handleSelectCoverFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file)
      return
    if (!file.type.startsWith('image/')) {
      setError('请选择图片文件（JPG、PNG 或 WebP）')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('图片文件过大，请选择 15MB 以内的图片')
      return
    }
    setError('')
    setCropFile(file)
  }

  async function handleConfirmCoverCrop(dataUrl: string) {
    setCropFile(null)
    setUploadingCover(true)
    setError('')
    try {
      const uploaded = await api.uploadMedia(dataUrl)
      setCoverUrl(uploaded.url)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '封面上传失败')
    }
    finally {
      setUploadingCover(false)
    }
  }

  async function handleSubmit() {
    const cleanDest = destination.trim()
    const cleanTitle = title.trim()
    if (!cleanDest) {
      setError('请输入目的地')
      return
    }
    if (!cleanTitle) {
      setError('请输入行程名称')
      return
    }
    if (!startDate || !endDate) {
      setError('请选择完整的出行日期')
      return
    }
    const safeEnd = endDate < startDate ? startDate : endDate
    setError('')
    setSubmitting(true)
    try {
      const res = await api.updateTrip(trip.id, {
        title: cleanTitle,
        destination: cleanDest,
        countryCode: countryCode || (scope === 'domestic' ? 'CN' : 'JP'),
        scope,
        startDate,
        endDate: safeEnd,
        baseCurrency,
        timezone: timezone.trim() || 'Asia/Shanghai',
        coverTheme,
        coverUrl: coverUrl.trim(),
        notes: notes.trim(),
      })
      onUpdated(res.trip)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    }
    finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <SheetModal
        title="编辑行程信息"
        subtitle="修改后将实时同步给所有同行伙伴"
        onClose={onClose}
        maxWidth={480}
        footer={(
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={onClose} className="h-9.5 d-btn-white px-4 text-xs">
              取消
            </button>
            <button
              type="button"
              disabled={submitting || uploadingCover}
              onClick={handleSubmit}
              className="h-9.5 d-btn-black px-5 text-xs font-semibold"
            >
              {submitting ? '正在保存...' : '保存修改'}
            </button>
          </div>
        )}
      >
        <div className="flex flex-col gap-4">
          {error && (
            <div className="border border-[#FECACA] rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#DC2626] font-medium">
              {error}
            </div>
          )}

          {/* Cover Photo Preview + Upload/URL */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-ink font-medium">行程封面</label>
              {coverUrl.trim() && (
                <button
                  type="button"
                  onClick={() => setCoverUrl('')}
                  className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] text-muted font-medium transition hover:text-ink"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>恢复自动配图</span>
                </button>
              )}
            </div>

            <input
              ref={coverFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSelectCoverFile}
              className="hidden"
            />

            <div
              className="relative h-32 w-full overflow-hidden rounded-[18px] bg-cover bg-center shadow-sm"
              style={{ background: activeTheme.gradient }}
            >
              {displayCoverUrl && !coverPreviewFailed && (
                <img
                  src={displayCoverUrl}
                  alt={destination || trip.destination}
                  onError={() => setCoverPreviewFailed(true)}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, rgba(20,21,24,0.08) 0%, rgba(20,21,24,0.52) 100%)',
                }}
              />

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="rounded-full bg-black/32 px-2.5 py-1 text-[11px] text-white/92 font-medium backdrop-blur-md">
                  {coverUrl.trim() ? '自定义封面' : '目的地自动配图'}
                </span>
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => coverFileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-white/25 rounded-full bg-white/92 px-3 py-1.5 text-[11px] text-ink font-semibold shadow-sm backdrop-blur-md transition disabled:cursor-wait hover:bg-white"
                >
                  {uploadingCover
                    ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>上传中...</span>
                        </>
                      )
                    : (
                        <>
                          <Upload className="h-3 w-3" />
                          <span>上传并裁剪</span>
                        </>
                      )}
                </button>
              </div>
            </div>

            <input
              type="url"
              value={coverUrl}
              onChange={e => setCoverUrl(e.target.value)}
              placeholder="或粘贴图片链接 (https://...)"
              className="tm-glass-input h-9.5 w-full border border-border rounded-[12px] bg-surface px-3 text-xs text-ink outline-none transition focus:border-obsidian placeholder:text-subtle"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">行程名称</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              maxLength={80}
              placeholder="例如：东京 · 追番看海"
              className="tm-glass-input h-10 w-full border border-border rounded-[14px] bg-surface px-3 text-sm text-ink outline-none transition focus:border-obsidian placeholder:text-subtle"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs text-ink font-medium">目的地</label>
              {inferring && (
                <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  识别币种与范围...
                </span>
              )}
            </div>
            <input
              type="text"
              value={destination}
              onChange={e => handleDestinationChange(e.target.value)}
              maxLength={80}
              placeholder="例如：京都 · 大阪 / 大理"
              className="tm-glass-input h-10 w-full border border-border rounded-[14px] bg-surface px-3 text-sm text-ink outline-none transition focus:border-obsidian placeholder:text-subtle"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs text-ink font-medium">出行日期</label>
              <span className="text-xs text-muted font-medium tabular-nums">
                共
                {' '}
                {tripDays}
                {' 天'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  if (!e.target.value)
                    return
                  const nextStart = e.target.value
                  setStartDate(nextStart)
                  if (endDate < nextStart)
                    setEndDate(nextStart)
                }}
                className="tm-glass-input h-10 w-full border border-border rounded-[14px] bg-surface px-3 text-sm text-ink font-medium tabular-nums outline-none focus:border-obsidian"
              />
              <input
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => {
                  if (!e.target.value)
                    return
                  setEndDate(e.target.value < startDate ? startDate : e.target.value)
                }}
                className="tm-glass-input h-10 w-full border border-border rounded-[14px] bg-surface px-3 text-sm text-ink font-medium tabular-nums outline-none focus:border-obsidian"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-ink font-medium">记账币种</label>
              <AppSelect
                value={baseCurrency}
                onChange={setBaseCurrency}
                showSearch
                className="h-10 w-full"
                options={CURRENCIES.map(c => ({
                  value: c.code,
                  label: `${c.code} ${c.name}`,
                }))}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-ink font-medium">旅行范围</label>
              <div className="grid grid-cols-2 h-10 border border-border rounded-[14px] bg-canvas p-0.5">
                {(['domestic', 'international'] as const).map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setScope(s)
                      if (s === 'domestic') {
                        setCountryCode('CN')
                        setTimezone('Asia/Shanghai')
                      }
                      else if (countryCode === 'CN') {
                        setCountryCode('')
                      }
                    }}
                    className={`cursor-pointer border-0 rounded-[11px] text-xs font-medium transition ${
                      scope === s
                        ? 'bg-surface text-ink font-semibold shadow-xs'
                        : 'bg-transparent text-muted hover:text-ink'
                    }`}
                  >
                    {s === 'domestic' ? '国内' : '出境'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">旅行说明 / 简介</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="写下这段旅程的亮点、注意事项或集合安排，会同步展示在邀请海报和加入弹窗中..."
              className="tm-glass-input w-full resize-none border border-border rounded-[14px] bg-surface px-3 py-2.5 text-sm text-ink leading-relaxed outline-none transition focus:border-obsidian placeholder:text-subtle"
            />
            <div className="mt-1 text-right text-[11px] text-subtle tabular-nums">
              {notes.length}
              /1000
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs text-ink font-medium">默认主题色（无封面图时使用）</label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(COVER_THEMES).map(([key, theme]) => {
                const active = coverTheme === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCoverTheme(key)}
                    className={`inline-flex cursor-pointer items-center gap-2 border rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-obsidian bg-obsidian text-white shadow-sm'
                        : 'border-border bg-surface text-muted hover:text-ink'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/40"
                      style={{ background: theme.gradient }}
                    />
                    <span>{theme.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </SheetModal>

      {cropFile && (
        <ImageCropModal
          file={cropFile}
          title="裁剪行程封面"
          aspect={16 / 9}
          outputWidth={1280}
          onCancel={() => setCropFile(null)}
          onConfirm={handleConfirmCoverCrop}
        />
      )}
    </>
  )
}
