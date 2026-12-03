import type { TripScope } from '@travelme/shared'
import { CURRENCIES, DESTINATION_PRESETS } from '@travelme/shared'
import { Globe, MapPin, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api'
import { COVER_THEMES } from '../../lib/constants'

interface CreateTripModalProps {
  onClose: () => void
  onCreated: (tripId: string) => void
}

function todayISO(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

export function CreateTripModal({ onClose, onCreated }: CreateTripModalProps) {
  const [title, setTitle] = useState('')
  const [destination, setDestination] = useState('')
  const [countryCode, setCountryCode] = useState('CN')
  const [scope, setScope] = useState<TripScope>('domestic')
  const [startDate, setStartDate] = useState(() => todayISO(7))
  const [endDate, setEndDate] = useState(() => todayISO(11))
  const [baseCurrency, setBaseCurrency] = useState('CNY')
  const [timezone, setTimezone] = useState('Asia/Shanghai')
  const [coverTheme, setCoverTheme] = useState('sakura')
  const [submitting, setSubmitting] = useState(false)

  function applyPreset(preset: typeof DESTINATION_PRESETS[number]) {
    setTitle(`${preset.name} 行程`)
    setDestination(preset.name)
    setCountryCode(preset.countryCode)
    setScope(preset.scope)
    setBaseCurrency(preset.baseCurrency)
    setTimezone(preset.timezone)
    setCoverTheme(preset.coverTheme)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await api.createTrip({
        title,
        destination,
        countryCode,
        scope,
        startDate,
        endDate: endDate < startDate ? startDate : endDate,
        baseCurrency,
        timezone,
        coverTheme,
      })
      onCreated(res.trip.id)
    }
    catch (err) {
      console.error(err)
    }
    finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-0 sm:items-center sm:p-4">
      <div className="safe-bottom max-h-90dvh w-full overflow-x-hidden overflow-y-auto border border-border rounded-t-3xl bg-surface p-5 shadow-xl sm:max-w-500px sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="m-0 inline-flex items-center gap-1.5 text-lg text-ink font-extrabold">
            <Sparkles className="h-4 w-4 text-sage-dark" />
            新建行程
          </h3>
          <button type="button" onClick={onClose} className="h-8 w-8 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4">
          <div className="mb-2 text-xs text-muted font-semibold">热门目的地</div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {DESTINATION_PRESETS.map(p => (
              <button
                key={p.name}
                type="button"
                onClick={() => applyPreset(p)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 border border-border rounded-full bg-cream px-3 py-1.5 text-xs text-ink font-medium transition hover:border-sage"
              >
                {p.scope === 'international'
                  ? <Globe className="h-3.5 w-3.5 text-sky-dark" />
                  : <MapPin className="h-3.5 w-3.5 text-sage-dark" />}
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            {([
              ['domestic', '国内旅游', MapPin],
              ['international', '跨国旅游', Globe],
            ] as const).map(([val, label, Icon]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setScope(val)
                  if (val === 'domestic') {
                    setBaseCurrency('CNY')
                    setTimezone('Asia/Shanghai')
                    setCountryCode('CN')
                  }
                }}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 border-[1.5px] rounded-2xl py-2.5 text-xs font-bold transition ${
                  scope === val ? 'bg-sage-soft border-sage text-sage-dark' : 'bg-cream/60 border-border text-muted'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted font-semibold">行程名称</label>
            <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="例如：关西红叶行" className="input-soft" />
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted font-semibold">目的地</label>
            <input required value={destination} onChange={e => setDestination(e.target.value)} placeholder="例如：京都 · 大阪 / 大理" className="input-soft" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">出发日期</label>
              <input type="date" required value={startDate} onChange={e => setStartDate(e.target.value)} className="input-soft text-xs" />
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">返程日期</label>
              <input type="date" required value={endDate} min={startDate} onChange={e => setEndDate(e.target.value)} className="input-soft text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">记账本位币</label>
              <select value={baseCurrency} onChange={e => setBaseCurrency(e.target.value)} className="input-soft">
                {CURRENCIES.map(c => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                    {' · '}
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">目的地时区</label>
              <input value={timezone} onChange={e => setTimezone(e.target.value)} placeholder="Asia/Tokyo" className="input-soft" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-muted font-semibold">封面配色</label>
            <div className="flex gap-2">
              {Object.entries(COVER_THEMES).map(([key, theme]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCoverTheme(key)}
                  style={{ backgroundColor: theme.bg, borderColor: coverTheme === key ? theme.accent : '#EAE3D8' }}
                  className="flex-1 cursor-pointer border-2 rounded-xl py-2 text-[11px] text-ink font-semibold"
                >
                  {theme.label.slice(0, 2)}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" disabled={submitting} className="mt-2 w-full btn-primary py-3">
            {submitting ? '创建中...' : '创建行程'}
          </button>
        </form>
      </div>
    </div>
  )
}
