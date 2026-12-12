import type { TripScope } from '@travelme/shared'
import type { Dayjs } from 'dayjs'
import { CURRENCIES, DESTINATION_PRESETS } from '@travelme/shared'
import { DatePicker, Select } from 'antd'
import dayjs from 'dayjs'
import { Calendar, Coins, Compass, Globe2, Loader2, MapPin } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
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
      title="规划"
      mutedTitle="新行程"
      onClose={onClose}
      maxWidth={470}
      footer={(
        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmit}
          className="h-12.5 w-full d-btn-black text-[15px]"
        >
          {submitting ? '正在创建...' : '创建行程'}
        </button>
      )}
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="rounded-2xl bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        {/* Stacked Pure-White Row Cards */}
        <div className="flex items-center gap-3.5 d-row">
          <span className="h-9.5 w-9.5 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <MapPin className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-subtle font-medium">目的地</span>
              {inferring && (
                <span className="inline-flex items-center gap-1 text-[10px] text-muted">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  自动识别国家与币种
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
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-sm text-ink font-semibold outline-none placeholder:text-subtle/70 placeholder:font-normal"
            />
          </div>
        </div>

        <div className="flex items-center gap-3.5 d-row">
          <span className="h-9.5 w-9.5 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <Compass className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-subtle font-medium">行程名称</div>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder={destination.trim() ? `${destination.trim()} ${tripDays}日游` : '留空将自动命名'}
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-sm text-ink font-semibold outline-none placeholder:text-subtle/70 placeholder:font-normal"
            />
          </div>
        </div>

        <div className="sheet-inline-control flex items-center gap-3.5 d-row">
          <span className="h-9.5 w-9.5 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <Calendar className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-subtle font-medium">出行日期</span>
              <span className="text-[11px] text-muted font-semibold tabular-nums">
                {tripDays}
                {' 天'}
              </span>
            </div>
            <DatePicker.RangePicker
              value={dates}
              allowClear={false}
              onChange={(vals) => {
                if (vals && vals[0] && vals[1])
                  setDates([vals[0], vals[1]])
              }}
              className="mt-0.5 w-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="sheet-inline-control flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Coins className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">记账币种</div>
              <Select
                value={baseCurrency}
                onChange={setBaseCurrency}
                showSearch
                optionFilterProp="label"
                className="w-full"
                options={CURRENCIES.map(c => ({
                  value: c.code,
                  label: `${c.code} ${c.name}`,
                }))}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Globe2 className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">旅行范围</div>
              <div className="mt-1 flex items-center gap-1.5">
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
                    className={`cursor-pointer border-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      scope === s
                        ? 'bg-[#111111] text-white'
                        : 'bg-canvas text-muted hover:text-ink'
                    }`}
                  >
                    {s === 'domestic' ? '国内' : '出境'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Borderless Floating Destination Chips */}
        <div className="pt-1">
          <div className="mb-2 text-xs text-muted font-medium">快捷目的地</div>
          <div className="flex flex-wrap gap-2">
            {DESTINATION_PRESETS.map((p) => {
              const active = selectedPreset === p.name
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`px-3.5 py-1.5 text-xs font-semibold ${active ? 'd-pill-active' : 'd-pill-inactive'}`}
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
