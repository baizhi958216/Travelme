import type { ChecklistCategory, ChecklistItemDTO } from '@travelme/shared'
import { Backpack, Check, Plus, Trash2 } from 'lucide-react'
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

  const doneCount = items.filter(c => c.isDone).length
  const totalCount = items.length

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim())
      return
    await onAdd(title.trim(), category)
    setTitle('')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="card-soft p-4">
        <div className="mb-2 flex items-center justify-between text-xs font-bold">
          <span className="inline-flex items-center gap-1.5">
            <Backpack className="h-3.5 w-3.5 text-sage-dark" />
            打包进度
          </span>
          <span className="text-sage-dark">
            {doneCount}
            {' / '}
            {totalCount}
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-cream">
          <div
            className="h-full rounded-full bg-sage transition-all duration-300"
            style={{ width: `${totalCount ? (doneCount / totalCount) * 100 : 0}%` }}
          />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap gap-2 card-soft p-3 sm:flex-nowrap">
        <select
          value={category}
          onChange={e => setCategory(e.target.value as ChecklistCategory)}
          className="input-soft text-xs !w-auto"
        >
          {Object.entries(CHECKLIST_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <input
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="添加待办物品"
          className="input-soft flex-1"
        />
        <button type="submit" className="btn-primary shrink-0 text-xs">
          <Plus className="h-3.5 w-3.5" />
          添加
        </button>
      </form>

      <div className="flex flex-col gap-2">
        {items.map((item) => {
          const cMeta = CHECKLIST_META[item.category] ?? CHECKLIST_META.essentials
          const CheckCatIcon = cMeta.icon
          return (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-3 card-soft px-3.5 py-3 transition ${item.isDone ? 'opacity-65' : ''}`}
            >
              <button
                type="button"
                onClick={() => onToggle(item.id, item.isDone)}
                className="flex flex-1 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left"
              >
                <span className={`h-5 w-5 flex shrink-0 items-center justify-center border-2 rounded-lg transition ${
                  item.isDone ? 'bg-sage border-sage text-white' : 'border-border bg-white'
                }`}
                >
                  {item.isDone && <Check className="h-3.5 w-3.5" />}
                </span>
                <CheckCatIcon className="h-4 w-4 shrink-0 text-muted" />
                <span className={`text-sm font-medium ${item.isDone ? 'line-through text-muted' : 'text-ink'}`}>
                  {item.title}
                </span>
              </button>
              <button type="button" onClick={() => onDelete(item.id)} className="h-7 w-7 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted hover:text-sakura-dark">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
