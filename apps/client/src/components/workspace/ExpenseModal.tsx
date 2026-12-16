import type { ActivityCategory, TripMemberDTO } from '@travelme/shared'
import { CURRENCIES, getExchangeRate } from '@travelme/shared'
import dayjs from 'dayjs'
import { ArrowRightLeft, Check } from 'lucide-react'
import { useState } from 'react'
import { useExchangeRates } from '../../hooks/useExchangeRates'
import { ACTIVITY_META, formatMoney } from '../../lib/constants'
import { AppInputNumber, AppSelect } from '../ui/Controls'
import { SheetModal } from '../ui/SheetModal'

interface ExpenseModalProps {
  baseCurrency: string
  currentUserId: string
  members: TripMemberDTO[]
  onClose: () => void
  onSave: (payload: Record<string, unknown>) => Promise<void>
}

export function ExpenseModal({ baseCurrency, currentUserId, members, onClose, onSave }: ExpenseModalProps) {
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [currency, setCurrency] = useState(baseCurrency)
  const [category, setCategory] = useState<ActivityCategory>('food')
  const [paidBy, setPaidBy] = useState(currentUserId)
  const [splitIds, setSplitIds] = useState<string[]>(() => members.map(m => m.userId))
  const [spentAt, setSpentAt] = useState<string>(() => dayjs().format('YYYY-MM-DD'))
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { ratesToCNY, source: rateSource } = useExchangeRates()
  const activeRate = getExchangeRate(currency, baseCurrency, ratesToCNY)

  function toggleSplit(userId: string) {
    setSplitIds(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId])
  }

  async function handleSubmit() {
    if (!title.trim()) {
      setError('请输入消费项目名称')
      return
    }
    const num = Number(amount)
    if (!num || num <= 0) {
      setError('请输入大于 0 的金额')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await onSave({
        title: title.trim(),
        amount: num,
        currency,
        exchangeRate: currency !== baseCurrency ? activeRate : 1,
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
    <SheetModal
      title="记一笔消费"
      onClose={onClose}
      maxWidth={460}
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
            {submitting ? '正在保存...' : '保存账单'}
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
          <label className="mb-1.5 block text-xs text-ink font-medium">消费项目</label>
          <input
            type="text"
            autoFocus
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="例如：先斗町晚餐 / 新干线车票"
            className="h-9.5 w-full border border-border rounded-lg border-solid bg-surface px-3 text-sm text-ink outline-none transition focus:border-ink placeholder:text-subtle"
          />
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-7">
            <label className="mb-1.5 block text-xs text-ink font-medium">消费金额</label>
            <AppInputNumber min={0.01} step={10} value={amount} onChange={setAmount} className="h-9.5 w-full" placeholder="0.00" />
          </div>

          <div className="col-span-5">
            <label className="mb-1.5 block text-xs text-ink font-medium">币种</label>
            <AppSelect
              value={currency}
              onChange={setCurrency}
              showSearch
              className="h-9.5 w-full"
              options={CURRENCIES.map(c => ({ value: c.code, label: `${c.code} ${c.name}` }))}
            />
          </div>
        </div>

        {currency !== baseCurrency && Number(amount) > 0 && (
          <div className="flex items-center justify-between gap-2 border border-border rounded-lg bg-canvas px-3.5 py-2 text-xs text-ink font-medium tabular-nums">
            <div className="flex items-center gap-1.5">
              <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-muted" />
              <span>
                {rateSource === 'live' ? '实时折合' : '参考折合'}
                ：≈
                {' '}
                <strong>{formatMoney(Number(amount) * activeRate, baseCurrency)}</strong>
                {' '}
                (
                {baseCurrency}
                )
              </span>
            </div>
            <span className="shrink-0 text-[11px] text-subtle">
              1
              {' '}
              {currency}
              {' ≈ '}
              {activeRate.toFixed(4)}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">付款人</label>
            <AppSelect
              value={paidBy}
              onChange={setPaidBy}
              className="h-9.5 w-full"
              options={members.map(m => ({ value: m.userId, label: m.user.name }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-ink font-medium">日期</label>
            <input
              type="date"
              value={spentAt}
              onChange={e => e.target.value && setSpentAt(e.target.value)}
              className="tm-glass-input h-9.5 w-full border border-border rounded-[14px] bg-surface px-3 text-sm text-ink font-medium tabular-nums outline-none focus:border-obsidian"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs text-ink font-medium">消费分类</label>
          <AppSelect
            value={category}
            onChange={val => setCategory(val as ActivityCategory)}
            className="h-9.5 w-full"
            options={(Object.entries(ACTIVITY_META) as Array<[ActivityCategory, typeof ACTIVITY_META[ActivityCategory]]>).map(([k, v]) => ({
              value: k,
              label: v.label,
            }))}
          />
        </div>

        <div>
          <label className="mb-2 block text-xs text-ink font-medium">参与平摊成员</label>
          <div className="flex flex-wrap gap-1.5">
            {members.map((m) => {
              const checked = splitIds.includes(m.userId)
              return (
                <button
                  key={m.userId}
                  type="button"
                  onClick={() => toggleSplit(m.userId)}
                  className={`px-3 py-1.5 text-xs font-medium ${checked ? 'd-pill-active' : 'd-pill-inactive'}`}
                >
                  {checked && <Check className="h-3 w-3" />}
                  <span>{m.user.name}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </SheetModal>
  )
}
