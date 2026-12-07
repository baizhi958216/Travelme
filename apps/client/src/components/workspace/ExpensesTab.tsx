import type { TripDetailDTO, UserPublic } from '@travelme/shared'
import { calculateSettlements } from '@travelme/shared'
import { Popconfirm } from 'antd'
import { ArrowRight, Check, Plus, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { ACTIVITY_META, formatMoney } from '../../lib/constants'

interface ExpensesTabProps {
  trip: TripDetailDTO
  memberMap: Map<string, UserPublic>
  onAdd: () => void
  onDelete: (expenseId: string) => void
}

export function ExpensesTab({ trip, memberMap, onAdd, onDelete }: ExpensesTabProps) {
  const totalBaseSpent = useMemo(
    () => trip.expenses.reduce((sum, e) => sum + e.baseAmount, 0),
    [trip.expenses],
  )

  const settlements = useMemo(
    () => calculateSettlements(trip.expenses),
    [trip.expenses],
  )

  const avgSpent = totalBaseSpent / Math.max(1, trip.members.length)

  return (
    <div className="flex flex-col gap-4">
      {/* Crisp Obsidian Summary Card */}
      <div className="flex flex-col justify-between gap-5 rounded-[22px] bg-obsidian p-6 text-white sm:flex-row sm:items-end">
        <div>
          <div className="text-xs text-white/60 font-medium">
            行程总花费 (
            {trip.baseCurrency}
            )
          </div>
          <div className="mt-1.5 text-4xl font-bold tracking-tight tabular-nums">
            {formatMoney(totalBaseSpent, trip.baseCurrency)}
          </div>
          <div className="mt-2.5 flex items-center gap-3 text-xs text-white/70 tabular-nums">
            <span>
              {trip.expenses.length}
              {' 笔消费'}
            </span>
            <span>·</span>
            <span>
              人均约
              {' '}
              <strong className="text-white">{formatMoney(avgSpent, trip.baseCurrency)}</strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onAdd}
          className="h-11 inline-flex cursor-pointer items-center justify-center gap-1.5 border-0 rounded-full bg-white px-5 text-sm text-ink font-semibold transition hover:bg-soft"
        >
          <Plus className="h-4 w-4" />
          <span>记一笔</span>
        </button>
      </div>

      {/* AA Settlement */}
      <div className="d-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="m-0 text-sm text-ink font-bold">AA 智能结算</h3>
          <span className="text-xs text-subtle">自动抵消多人往来</span>
        </div>

        {settlements.length === 0
          ? (
              <div className="flex items-center gap-2 rounded-2xl bg-canvas px-4 py-3 text-xs text-ink font-medium">
                <span className="h-5 w-5 flex items-center justify-center rounded-full bg-obsidian text-white">
                  <Check className="h-3 w-3" />
                </span>
                <span>目前所有同行成员账目已结清，无需相互转账</span>
              </div>
            )
          : (
              <div className="flex flex-col gap-2">
                {settlements.map((s) => {
                  const fromUser = memberMap.get(s.fromUserId)
                  const toUser = memberMap.get(s.toUserId)
                  return (
                    <div
                      key={`${s.fromUserId}-${s.toUserId}`}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3"
                    >
                      <div className="flex items-center gap-2 text-xs text-ink font-semibold">
                        <span
                          style={{ backgroundColor: fromUser?.avatarColor || '#141416' }}
                          className="h-6.5 w-6.5 flex items-center justify-center rounded-full text-[11px] text-white"
                        >
                          {(fromUser?.name || '成').slice(0, 1)}
                        </span>
                        <span>{fromUser?.name || '成员'}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-subtle" />
                        <span
                          style={{ backgroundColor: toUser?.avatarColor || '#3B82F6' }}
                          className="h-6.5 w-6.5 flex items-center justify-center rounded-full text-[11px] text-white"
                        >
                          {(toUser?.name || '成').slice(0, 1)}
                        </span>
                        <span>{toUser?.name || '成员'}</span>
                      </div>
                      <span className="text-sm text-ink font-bold tabular-nums">
                        {formatMoney(s.amount, trip.baseCurrency)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
      </div>

      {/* Expense Ledger */}
      <div className="d-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="m-0 text-sm text-ink font-bold">账单流水</h3>
          <span className="text-xs text-muted tabular-nums">
            {trip.expenses.length}
            {' 笔'}
          </span>
        </div>

        {trip.expenses.length === 0
          ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <p className="mb-4 mt-0 text-sm text-muted">还没有消费记录，旅途中随时记一笔。</p>
                <button type="button" onClick={onAdd} className="h-10 d-btn-black px-5 text-xs">
                  <Plus className="h-4 w-4" />
                  <span>记第一笔账</span>
                </button>
              </div>
            )
          : (
              <div className="divide-y divide-soft">
                {trip.expenses.map((exp) => {
                  const meta = ACTIVITY_META[exp.category] ?? ACTIVITY_META.food
                  const Icon = meta.icon
                  const payer = memberMap.get(exp.paidByUserId)
                  return (
                    <div key={exp.id} className="flex items-center justify-between gap-3 py-3.5">
                      <div className="min-w-0 flex flex-1 items-center gap-3">
                        <span className="h-10 w-10 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm text-ink font-semibold">{exp.title}</div>
                          <div className="mt-0.5 text-xs text-muted tabular-nums">
                            {payer?.name || '成员'}
                            {' 付款 · '}
                            {exp.splitUserIds.length}
                            {' 人平摊 · '}
                            {exp.spentAt}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <div className="text-right tabular-nums">
                          <div className="text-sm text-ink font-bold">
                            {formatMoney(exp.amount, exp.currency)}
                          </div>
                          {exp.currency !== trip.baseCurrency && (
                            <div className="text-[11px] text-muted">
                              {'≈ '}
                              {formatMoney(exp.baseAmount, trip.baseCurrency)}
                            </div>
                          )}
                        </div>
                        <Popconfirm
                          title="确认删除这条消费记录？"
                          okText="删除"
                          cancelText="取消"
                          okButtonProps={{ danger: true }}
                          onConfirm={() => onDelete(exp.id)}
                        >
                          <button
                            type="button"
                            aria-label="删除消费记录"
                            className="h-8 w-8 flex cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-subtle transition hover:bg-soft hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </Popconfirm>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
      </div>
    </div>
  )
}
