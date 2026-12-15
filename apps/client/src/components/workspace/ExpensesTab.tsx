import type { TripDetailDTO, UserPublic } from '@travelme/shared'
import { calculateSettlements } from '@travelme/shared'
import { Popconfirm } from 'antd'
import { ArrowRight, Check, Plus, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { ACTIVITY_META, formatMoney } from '../../lib/constants'
import { UserAvatar } from '../ui/UserAvatar'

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
    <div className="flex flex-col gap-5">
      {/* Editorial Ledger Summary Card */}
      <div className="d-card p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="text-xs text-muted font-medium tracking-wide">
              行程总花费 (
              {trip.baseCurrency}
              )
            </div>
            <div className="mt-1.5 text-4xl text-ink font-bold tracking-[-0.03em] tabular-nums sm:text-[42px]">
              {formatMoney(totalBaseSpent, trip.baseCurrency)}
            </div>
          </div>

          <button
            type="button"
            onClick={onAdd}
            className="h-10.5 d-btn-black self-start px-5 text-xs font-semibold sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>记一笔</span>
          </button>
        </div>

        <div className="grid grid-cols-3 mt-6 gap-3 rounded-2xl bg-canvas/85 p-4 text-xs tabular-nums">
          <div>
            <div className="text-subtle">人均分摊</div>
            <div className="mt-1 text-sm text-ink font-semibold">
              {formatMoney(avgSpent, trip.baseCurrency)}
            </div>
          </div>
          <div>
            <div className="text-subtle">消费笔数</div>
            <div className="mt-1 text-sm text-ink font-semibold">
              {trip.expenses.length}
              {' 笔'}
            </div>
          </div>
          <div>
            <div className="text-subtle">参与人数</div>
            <div className="mt-1 text-sm text-ink font-semibold">
              {trip.members.length}
              {' 人'}
            </div>
          </div>
        </div>
      </div>

      {/* AA Settlement */}
      <div className="d-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="m-0 text-sm text-ink font-semibold">AA 结算方案</h3>
          <span className="text-xs text-subtle">自动抵消多人往来</span>
        </div>

        {settlements.length === 0
          ? (
              <div className="flex items-center gap-2 rounded-lg bg-canvas px-3.5 py-2.5 text-xs text-ink font-medium">
                <Check className="h-3.5 w-3.5 text-skyaccent" />
                <span>目前所有同行成员账目已结清，无需相互转账</span>
              </div>
            )
          : (
              <div className="divide-y divide-border">
                {settlements.map((s) => {
                  const fromUser = memberMap.get(s.fromUserId)
                  const toUser = memberMap.get(s.toUserId)
                  return (
                    <div
                      key={`${s.fromUserId}-${s.toUserId}`}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <div className="flex items-center gap-2 text-xs text-ink font-medium">
                        <UserAvatar
                          name={fromUser?.name || '成'}
                          avatarColor={fromUser?.avatarColor || '#18181B'}
                          avatarUrl={fromUser?.avatarUrl}
                          uppercase={false}
                          className="h-6 w-6 text-[11px]"
                        />
                        <span className="font-semibold">{fromUser?.name || '成员'}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-subtle" />
                        <UserAvatar
                          name={toUser?.name || '成'}
                          avatarColor={toUser?.avatarColor || '#1D4E5F'}
                          avatarUrl={toUser?.avatarUrl}
                          uppercase={false}
                          className="h-6 w-6 text-[11px]"
                        />
                        <span className="font-semibold">{toUser?.name || '成员'}</span>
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
          <h3 className="m-0 text-sm text-ink font-semibold">账单流水</h3>
          <span className="text-xs text-muted tabular-nums">
            {trip.expenses.length}
            {' 笔'}
          </span>
        </div>

        {trip.expenses.length === 0
          ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <p className="mb-4 mt-0 text-sm text-muted">还没有消费记录，旅途中随时记一笔。</p>
                <button type="button" onClick={onAdd} className="h-9.5 d-btn-black px-4 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  <span>记第一笔账</span>
                </button>
              </div>
            )
          : (
              <div className="divide-y divide-border">
                {trip.expenses.map((exp) => {
                  const meta = ACTIVITY_META[exp.category] ?? ACTIVITY_META.food
                  const Icon = meta.icon
                  const payer = memberMap.get(exp.paidByUserId)
                  return (
                    <div key={exp.id} className="group flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0">
                      <div className="min-w-0 flex flex-1 items-center gap-3">
                        <span className="h-10 w-10 flex shrink-0 items-center justify-center rounded-full bg-soft text-ink">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm text-ink font-medium">{exp.title}</div>
                          <div className="mt-0.5 text-xs text-muted tabular-nums">
                            {payer?.name || '成员'}
                            {' 付款 · '}
                            {exp.splitUserIds.length}
                            {' 人平摊 · '}
                            {exp.spentAt}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <div className="text-right tabular-nums">
                          <div className="text-sm text-ink font-semibold">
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
                            className="h-7.5 w-7.5 flex cursor-pointer items-center justify-center border-0 rounded-md bg-transparent text-subtle transition hover:bg-soft hover:text-[#DC2626] focus:opacity-100 group-hover:opacity-100 sm:opacity-0"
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
