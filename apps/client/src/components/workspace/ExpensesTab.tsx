import type { TripDetailDTO, UserPublic } from '@travelme/shared'
import { calculateSettlements, getCurrencyInfo } from '@travelme/shared'
import { CheckCircle2, Handshake, Plus, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { ACTIVITY_META } from '../../lib/constants'

interface ExpensesTabProps {
  trip: TripDetailDTO
  memberMap: Map<string, UserPublic>
  onAdd: () => void
  onDelete: (expenseId: string) => void
}

export function ExpensesTab({ trip, memberMap, onAdd, onDelete }: ExpensesTabProps) {
  const baseCurr = getCurrencyInfo(trip.baseCurrency)

  const totalBaseSpent = useMemo(
    () => trip.expenses.reduce((sum, e) => sum + e.baseAmount, 0),
    [trip.expenses],
  )

  const settlements = useMemo(
    () => calculateSettlements(trip.expenses),
    [trip.expenses],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="card-soft bg-sage-soft/50 p-5">
          <div className="text-xs text-sage-dark font-semibold">
            总支出 (
            {trip.baseCurrency}
            )
          </div>
          <div className="mt-1 text-3xl text-ink font-extrabold">
            {baseCurr.symbol}
            {totalBaseSpent.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {trip.expenses.length}
            {' 笔 · 人均 '}
            {baseCurr.symbol}
            {(totalBaseSpent / Math.max(1, trip.members.length)).toFixed(2)}
          </div>
        </div>

        <div className="card-soft p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs text-ink font-bold">
              <Handshake className="h-3.5 w-3.5 text-sage-dark" />
              AA 结算
            </span>
          </div>
          {settlements.length === 0
            ? (
                <div className="inline-flex items-center gap-1.5 py-2 text-xs text-muted">
                  <CheckCircle2 className="h-3.5 w-3.5 text-sage-dark" />
                  账目已结清
                </div>
              )
            : (
                <div className="flex flex-col gap-1.5">
                  {settlements.map(s => (
                    <div key={`${s.fromUserId}-${s.toUserId}`} className="flex items-center justify-between rounded-xl bg-cream/70 px-3 py-2 text-xs">
                      <span>
                        <strong>{memberMap.get(s.fromUserId)?.name || '成员'}</strong>
                        {' → '}
                        <strong>{memberMap.get(s.toUserId)?.name || '成员'}</strong>
                      </span>
                      <span className="text-sage-dark font-extrabold">
                        {baseCurr.symbol}
                        {s.amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="m-0 text-sm text-ink font-extrabold">明细</h3>
        <button type="button" onClick={onAdd} className="btn-primary text-xs !px-3.5 !py-2">
          <Plus className="h-3.5 w-3.5" />
          记一笔
        </button>
      </div>

      {trip.expenses.length === 0
        ? (
            <div className="card-soft p-8 text-center text-xs text-muted">
              暂无消费记录
            </div>
          )
        : (
            <div className="flex flex-col gap-2.5">
              {trip.expenses.map((exp) => {
                const meta = ACTIVITY_META[exp.category] ?? ACTIVITY_META.food
                const CategoryIcon = meta.icon
                const cInfo = getCurrencyInfo(exp.currency)
                const payer = memberMap.get(exp.paidByUserId)
                return (
                  <div key={exp.id} className="flex items-center justify-between gap-3 card-soft p-3.5">
                    <div className="min-w-0 flex items-center gap-3">
                      <div style={{ backgroundColor: meta.bg, color: meta.color }} className="h-10 w-10 flex shrink-0 items-center justify-center rounded-2xl">
                        <CategoryIcon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm text-ink font-bold">{exp.title}</div>
                        <div className="mt-0.5 text-[11px] text-muted">
                          {payer?.name || '成员'}
                          {' 付 · '}
                          {exp.splitUserIds.length}
                          {' 人摊 · '}
                          {exp.spentAt}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <div className="text-right">
                        <div className="text-sm text-ink font-extrabold">
                          {cInfo.symbol}
                          {exp.amount.toFixed(2)}
                          {' '}
                          <span className="text-[10px] text-muted font-semibold">{exp.currency}</span>
                        </div>
                        {exp.currency !== trip.baseCurrency && (
                          <div className="text-[10px] text-sage-dark">
                            {'≈ '}
                            {baseCurr.symbol}
                            {exp.baseAmount.toFixed(2)}
                            {' '}
                            {trip.baseCurrency}
                          </div>
                        )}
                      </div>
                      <button type="button" onClick={() => onDelete(exp.id)} className="h-7 w-7 flex cursor-pointer items-center justify-center border-0 rounded-full bg-sakura-soft text-sakura-dark">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
    </div>
  )
}
