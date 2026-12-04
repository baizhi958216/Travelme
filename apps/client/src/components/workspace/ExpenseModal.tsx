import type { ActivityCategory, TripMemberDTO } from '@travelme/shared'
import { CURRENCIES, getCurrencyInfo, getExchangeRate } from '@travelme/shared'
import { Receipt, X } from 'lucide-react'
import { useState } from 'react'
import { ACTIVITY_META } from '../../lib/constants'

interface ExpenseModalProps {
  baseCurrency: string
  currentUserId: string
  members: TripMemberDTO[]
  onClose: () => void
  onSave: (payload: Record<string, unknown>) => Promise<void>
}

export function ExpenseModal({ baseCurrency, currentUserId, members, onClose, onSave }: ExpenseModalProps) {
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState(baseCurrency)
  const [category, setCategory] = useState<ActivityCategory>('food')
  const [paidBy, setPaidBy] = useState(currentUserId)
  const [splitIds, setSplitIds] = useState<string[]>(() => members.map(m => m.userId))
  const [spentAt, setSpentAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [submitting, setSubmitting] = useState(false)

  const baseCurr = getCurrencyInfo(baseCurrency)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const num = Number(amount)
    if (!num || num <= 0)
      return
    setSubmitting(true)
    try {
      await onSave({
        title: title.trim(),
        amount: num,
        currency,
        category,
        paidByUserId: paidBy,
        splitUserIds: splitIds.length > 0 ? splitIds : [paidBy],
        spentAt,
      })
      onClose()
    }
    finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-0 sm:items-center sm:p-4">
      <div className="safe-bottom max-h-90dvh w-full overflow-x-hidden overflow-y-auto border border-border rounded-t-3xl bg-surface p-5 shadow-xl sm:max-w-440px sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="m-0 inline-flex items-center gap-1.5 text-base text-ink font-extrabold">
            <Receipt className="h-4 w-4 text-sage-dark" />
            记一笔
          </h3>
          <button type="button" onClick={onClose} className="h-8 w-8 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted font-semibold">项目</label>
            <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="例如：晚餐 / 车票" className="input-soft" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2 min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">金额</label>
              <input type="number" required min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" className="input-soft" />
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">币种</label>
              <select value={currency} onChange={e => setCurrency(e.target.value)} className="input-soft">
                {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
              </select>
            </div>
          </div>

          {currency !== baseCurrency && Number(amount) > 0 && (
            <div className="rounded-xl bg-sage-soft px-3 py-1.5 text-[11px] text-sage-dark">
              {'≈ '}
              {baseCurr.symbol}
              {(Number(amount) * getExchangeRate(currency, baseCurrency)).toFixed(2)}
              {' '}
              {baseCurrency}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">付款人</label>
              <select value={paidBy} onChange={e => setPaidBy(e.target.value)} className="input-soft">
                {members.map(m => (
                  <option key={m.userId} value={m.userId}>{m.user.name}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs text-muted font-semibold">日期</label>
              <input type="date" value={spentAt} onChange={e => setSpentAt(e.target.value)} className="input-soft text-xs" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-muted font-semibold">分摊成员</label>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const checked = splitIds.includes(m.userId)
                return (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={() => {
                      setSplitIds(prev =>
                        checked ? prev.filter(id => id !== m.userId) : [...prev, m.userId],
                      )
                    }}
                    className={`cursor-pointer border rounded-full px-3 py-1.5 text-xs font-bold ${
                      checked ? 'bg-sage-soft border-sage text-sage-dark' : 'bg-cream border-border text-muted'
                    }`}
                  >
                    {m.user.name}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted font-semibold">分类</label>
            <select value={category} onChange={e => setCategory(e.target.value as ActivityCategory)} className="input-soft">
              {(Object.entries(ACTIVITY_META) as Array<[ActivityCategory, typeof ACTIVITY_META[ActivityCategory]]>).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>

          <button type="submit" disabled={submitting} className="mt-1 w-full btn-primary py-3">
            {submitting ? '保存中...' : '保存'}
          </button>
        </form>
      </div>
    </div>
  )
}
