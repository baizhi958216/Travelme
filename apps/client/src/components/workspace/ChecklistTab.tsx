import type { ChecklistCategory, ChecklistItemDTO } from '@travelme/shared'
import { Input, Select } from 'antd'
import { Check, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { CHECKLIST_META } from '../../lib/constants'

interface ChecklistTabProps {
  items: ChecklistItemDTO[]
  onAdd: (title: string, category: ChecklistCategory) => Promise<void>
  onToggle: (itemId: string, current: boolean) => void
  onDelete: (itemId: string) => void
}

export function ChecklistTab({ items, onAdd, onToggle, onDelete }: ChecklistTabProps) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ChecklistCategory>('essentials')
  const [adding, setAdding] = useState(false)

  const doneCount = items.filter(c => c.isDone).length
  const totalCount = items.length
  const percent = totalCount ? Math.round((doneCount / totalCount) * 100) : 0

  async function handleSubmit() {
    if (!title.trim() || adding)
      return
    setAdding(true)
    try {
      await onAdd(title.trim(), category)
      setTitle('')
    }
    finally {
      setAdding(false)
    }
  }

  return (
    <div className="d-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-lg font-bold tracking-tight">
          <span className="text-ink">行前</span>
          <span className="ml-1 text-subtle font-medium">准备清单</span>
        </h3>
        <span className="text-xs text-muted font-semibold tabular-nums">
          {doneCount}
          {' / '}
          {totalCount}
          {' ('}
          {percent}
          %)
        </span>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-soft">
        <div
          className="h-full rounded-full bg-obsidian transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Select
          value={category}
          onChange={val => setCategory(val)}
          className="sm:w-32"
          options={Object.entries(CHECKLIST_META).map(([k, v]) => ({
            value: k,
            label: v.label,
          }))}
        />
        <Input
          value={title}
          onChange={e => setTitle(e.target.value)}
          onPressEnter={handleSubmit}
          placeholder="添加要带的物品，例如：护照、充电宝、晴雨伞..."
          className="flex-1"
        />
        <button
          type="button"
          disabled={adding || !title.trim()}
          onClick={handleSubmit}
          className="h-11 d-btn-black shrink-0 px-5"
        >
          <Plus className="h-4 w-4" />
          <span>添加</span>
        </button>
      </div>

      <div className="mt-4 divide-y divide-soft">
        {items.length === 0
          ? (
              <div className="py-10 text-center text-sm text-muted">
                清单还是空的，把出发必备物品记下来吧。
              </div>
            )
          : items.map((item) => {
              const cMeta = CHECKLIST_META[item.category] ?? CHECKLIST_META.essentials
              return (
                <div
                  key={item.id}
                  onClick={() => onToggle(item.id, item.isDone)}
                  className="group flex cursor-pointer items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 flex flex-1 items-center gap-3">
                    <span
                      className={`h-5.5 w-5.5 flex shrink-0 items-center justify-center border-2 rounded-full transition-all ${
                        item.isDone
                          ? 'border-obsidian bg-obsidian text-white'
                          : 'border-border bg-surface group-hover:border-ink'
                      }`}
                    >
                      {item.isDone && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span
                      className={`truncate text-sm font-medium ${
                        item.isDone ? 'text-subtle line-through' : 'text-ink'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="shrink-0 rounded-full bg-canvas px-2.5 py-0.5 text-[11px] text-muted font-medium">
                      {cMeta.label}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="删除清单项"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(item.id)
                    }}
                    className="h-8 w-8 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-subtle transition hover:bg-soft hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            })}
      </div>
    </div>
  )
}
