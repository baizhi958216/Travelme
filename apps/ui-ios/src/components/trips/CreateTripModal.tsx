import type { TripScope } from '@travelme/shared'
import type { Dayjs } from 'dayjs'
import { api } from '@travelme/client-core'
import { CURRENCIES, DESTINATION_PRESETS } from '@travelme/shared'
import dayjs from 'dayjs'
import { Loader2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppSelect } from '../ui/Controls'
import { SheetModal } from '../ui/SheetModal'

interface CreateTripModalProps {
  initialPresetName?: string
  onClose: () => void
  onCreated: (tripId: string) => void
}

export function CreateTripModal({ initialPresetName, onClose, onCreated }: CreateTripModalProps) {
  const [scope, setScope] = useState<TripScope>('domestic')
  const [title, setTitle] = useState('')
  const [destination, setDestination] = useState('')
  const [dates, setDates] = useState<[Dayjs, Dayjs]>([dayjs().add(7, 'day'), dayjs().add(11, 'day')])
  const [baseCurrency, setBaseCurrency] = useState('CNY')
  const [timezone, setTimezone] = useState('Asia/Shanghai')
  const [countryCode, setCountryCode] = useState('CN')
  const [coverTheme, setCoverTheme] = useState('sky')
  const [selectedPreset, setSelectedPreset] = useState('')
  const [inferring, setInferring] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inferTimerRef = useRef<number | null>(null)
  const inferSeqRef = useRef(0)

  const tripDays = Math.max(1, dates[1].startOf('day').diff(dates[0].startOf('day'), 'day') + 1)

  useEffect(() => {
    return () => {
      if (inferTimerRef.current)
        window.clearTimeout(inferTimerRef.current)
    }
  }, [])

  const applyPreset = useCallback((preset: typeof DESTINATION_PRESETS[number]) => {
    if (inferTimerRef.current)
      window.clearTimeout(inferTimerRef.current)
    inferSeqRef.current += 1
    setInferring(false)
    setSelectedPreset(preset.name)
    setCountryCode(preset.countryCode)
    setDestination(preset.name)
    setScope(preset.scope)
    setBaseCurrency(preset.baseCurrency)
    setTimezone(preset.timezone)
    setCoverTheme(preset.coverTheme)
    setError('')
  }, [])

  useEffect(() => {
    if (!initialPresetName)
      return
    const match = DESTINATION_PRESETS.find(p => p.name === initialPresetName)
    if (match)
      applyPreset(match)
  }, [initialPresetName, applyPreset])

  function handleDestinationChange(val: string) {
    setDestination(val)
    setSelectedPreset('')
    if (inferTimerRef.current)
      window.clearTimeout(inferTimerRef.current)
    const trimmed = val.trim()
    if (trimmed.length < 2) {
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
    }, 480)
  }

  async function handleSubmit() {
    const dest = destination.trim()
    if (!dest) {
      setError('请输入目的地')
      return
    }
    const finalTitle = title.trim() || `${dest} ${tripDays}日游`
    setError('')
    setSubmitting(true)
    try {
      const [start, end] = dates
      const startDate = start.format('YYYY-MM-DD')
      const endDate = end.format('YYYY-MM-DD')
      const res = await api.createTrip({
        title: finalTitle,
        destination: dest,
        countryCode,
        scope,
        startDate,
        endDate: endDate < startDate ? startDate : endDate,
        baseCurrency,
        timezone: timezone.trim() || 'Asia/Shanghai',
        coverTheme,
      })
      onCreated(res.trip.id)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '创建失败')
    }
    finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetModal
      title="新建行程"
      onClose={onClose}
      maxWidth={480}
      footer={(
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9.5 d-btn-white px-4 text-xs">
            取消
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="h-9.5 d-btn-black px-5 text-xs font-semibold"
          >
            {submitting ? '正在创建...' : '创建行程'}
          </button>
        </div>
      )}
    >
      <div className="flex flex-col gap-4">
        {error && (
          <div className="border border-[#FECACA] rounded-lg bg-[#FEF2F2] px-3.5 py-2 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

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
            autoFocus
            value={destination}
            onChange={e => handleDestinationChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleSubmit()
              }
            }}
            placeholder="例如：京都 · 大阪 / 大理"
            className="h-10 w-full border border-border rounded-lg border-solid bg-surface px-3 text-sm text-ink outline-none transition focus:border-ink placeholder:text-subtle"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs text-ink font-medium">行程名称</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder={destination.trim() ? `${destination.trim()} ${tripDays}日游` : '留空将根据目的地自动命名'}
            className="h-10 w-full border border-border rounded-lg border-solid bg-surface px-3 text-sm text-ink outline-none transition focus:border-ink placeholder:text-subtle"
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
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="date"
              value={dates[0].format('YYYY-MM-DD')}
              onChange={(e) => {
                if (!e.target.value)
                  return
                const nextStart = dayjs(e.target.value)
                setDates([nextStart, dates[1].isBefore(nextStart) ? nextStart : dates[1]])
              }}
              className="tm-glass-input h-10 w-full min-w-0 border border-border rounded-[14px] bg-surface px-3 text-sm text-ink font-medium tabular-nums outline-none focus:border-obsidian"
            />
            <input
              type="date"
              min={dates[0].format('YYYY-MM-DD')}
              value={dates[1].format('YYYY-MM-DD')}
              onChange={(e) => {
                if (!e.target.value)
                  return
                const nextEnd = dayjs(e.target.value)
                setDates([dates[0], nextEnd.isBefore(dates[0]) ? dates[0] : nextEnd])
              }}
              className="tm-glass-input h-10 w-full min-w-0 border border-border rounded-[14px] bg-surface px-3 text-sm text-ink font-medium tabular-nums outline-none focus:border-obsidian"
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
            <div className="grid grid-cols-2 h-10 border border-border rounded-lg bg-canvas p-0.5">
              {(['domestic', 'international'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setScope(s)
                    if (s === 'domestic') {
                      setCountryCode('CN')
                      setBaseCurrency('CNY')
                      setTimezone('Asia/Shanghai')
                    }
                    else if (countryCode === 'CN') {
                      setCountryCode('')
                    }
                  }}
                  className={`cursor-pointer border-0 rounded-md text-xs font-medium transition ${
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

        {/* Clean Quick Destinations */}
        <div className="border-t border-border pt-3.5">
          <div className="mb-2 text-xs text-muted font-medium">快捷目的地</div>
          <div className="flex flex-wrap gap-1.5">
            {DESTINATION_PRESETS.map((p) => {
              const active = selectedPreset === p.name
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`px-2.5 py-1 text-xs font-medium ${active ? 'd-pill-active' : 'd-pill-inactive'}`}
                >
                  {p.name}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </SheetModal>
  )
}
