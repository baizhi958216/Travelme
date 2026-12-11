import type { ActivityCategory, TripMemberDTO } from '@travelme/shared'
import type { Dayjs } from 'dayjs'
import { CURRENCIES, getExchangeRate } from '@travelme/shared'
import { DatePicker, InputNumber, Select } from 'antd'
import dayjs from 'dayjs'
import { ArrowRightLeft, Calendar, Check, Coins, Receipt, User, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useExchangeRates } from '../../hooks/useExchangeRates'
import { ACTIVITY_META, formatMoney } from '../../lib/constants'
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
  const [spentAt, setSpentAt] = useState<Dayjs>(() => dayjs())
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
        spentAt: spentAt.format('YYYY-MM-DD'),
      })
      onClose()
    }
    finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetModal
      title="记一笔"
      mutedTitle="旅途消费"
      onClose={onClose}
      maxWidth={460}
      footer={(
        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmit}
          className="h-12.5 w-full d-btn-black text-[15px]"
        >
          {submitting ? '正在保存...' : '保存账单'}
        </button>
      )}
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="rounded-2xl bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3.5 d-row">
          <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <Receipt className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-subtle font-medium">消费项目</div>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="例如：先斗町晚餐 / 新干线车票"
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-sm text-ink font-semibold outline-none placeholder:text-subtle/70 placeholder:font-normal"
            />
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="sheet-inline-control col-span-7 flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Wallet className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">消费金额</div>
              <InputNumber min={0.01} step={10} value={amount} onChange={setAmount} className="!w-full" placeholder="0.00" />
            </div>
          </div>

          <div className="sheet-inline-control col-span-5 flex items-center gap-2.5 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Coins className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">币种</div>
              <Select
                value={currency}
                onChange={setCurrency}
                showSearch
                optionFilterProp="label"
                className="w-full"
                options={CURRENCIES.map(c => ({ value: c.code, label: `${c.code} ${c.name}` }))}
              />
            </div>
          </div>
        </div>

        {currency !== baseCurrency && Number(amount) > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface px-4 py-2.5 text-xs text-ink font-medium tabular-nums shadow-[0_1px_4px_rgba(17,17,17,0.03)]">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-muted" />
              <span>
                {rateSource === 'live' ? '实时汇率折合' : '参考折合'}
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
              {' '}
              {baseCurrency}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="sheet-inline-control flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <User className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">付款人</div>
              <Select
                value={paidBy}
                onChange={setPaidBy}
                className="w-full"
                options={members.map(m => ({ value: m.userId, label: m.user.name }))}
              />
            </div>
          </div>

          <div className="sheet-inline-control flex items-center gap-3 d-row">
            <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
              <Calendar className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-subtle font-medium">日期</div>
              <DatePicker
                value={spentAt}
                allowClear={false}
                onChange={v => v && setSpentAt(v)}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Category Chips */}
        <div className="pt-1">
          <div className="mb-2 text-xs text-muted font-medium">消费分类</div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.entries(ACTIVITY_META) as Array<[ActivityCategory, typeof ACTIVITY_META[ActivityCategory]]>).map(([k, v]) => {
              const Icon = v.icon
              const active = category === k
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCategory(k)}
                  className={`px-3 py-1.5 text-xs font-semibold ${active ? 'd-pill-active' : 'd-pill-inactive'}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{v.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Split Members Pills */}
        <div className="pt-1">
          <div className="mb-2 text-xs text-muted font-medium">参与平摊成员</div>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const checked = splitIds.includes(m.userId)
              return (
                <button
                  key={m.userId}
                  type="button"
                  onClick={() => toggleSplit(m.userId)}
                  className={`px-3.5 py-1.5 text-xs font-semibold ${checked ? 'd-pill-active' : 'd-pill-inactive'}`}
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
