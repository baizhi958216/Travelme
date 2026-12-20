import type { ChecklistCategory, ChecklistItemDTO } from '@travelme/shared'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CHECKLIST_META } from '../../lib/constants'
import { AppInput, AppSelect } from '../ui/Controls'

interface ChecklistTabProps {
  items: ChecklistItemDTO[]
  onAdd: (title: string, category: ChecklistCategory) => Promise<void>
  onToggle: (itemId: string, current: boolean) => void
  onUpdate: (itemId: string, updates: { title: string, category: ChecklistCategory }) => Promise<boolean>
  onDelete: (itemId: string) => void
}

export function ChecklistTab({ items, onAdd, onToggle, onUpdate, onDelete }: ChecklistTabProps) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ChecklistCategory>('essentials')
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editCategory, setEditCategory] = useState<ChecklistCategory>('essentials')
  const [saving, setSaving] = useState(false)

  const doneCount = items.filter(c => c.isDone).length
  const totalCount = items.length
  const percent = totalCount ? Math.round((doneCount / totalCount) * 100) : 0

  useEffect(() => {
    if (editingId && !items.some(item => item.id === editingId)) {
      setEditingId(null)
      setEditTitle('')
      setEditCategory('essentials')
    }
  }, [editingId, items])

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

  function startEdit(item: ChecklistItemDTO) {
    if (saving)
      return
    setEditingId(item.id)
    setEditTitle(item.title)
    setEditCategory(item.category)
  }

  function cancelEdit() {
    if (saving)
      return
    setEditingId(null)
  }

  async function handleSaveEdit(item: ChecklistItemDTO) {
    const nextTitle = editTitle.trim()
    if (!nextTitle || saving)
      return
    if (nextTitle === item.title && editCategory === item.category) {
      setEditingId(null)
      return
    }
    setSaving(true)
    try {
      const ok = await onUpdate(item.id, { title: nextTitle, category: editCategory })
      if (ok)
        setEditingId(curr => (curr === item.id ? null : curr))
    }
    finally {
      setSaving(false)
    }
  }

  return (
    <div className="d-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-base text-ink font-semibold tracking-tight">
          行前准备清单
        </h3>
        <span className="text-xs text-muted font-medium tabular-nums">
          已完成
          {' '}
          {doneCount}
          {' / '}
          {totalCount}
          {' ('}
          {percent}
          %)
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-soft">
        <div
          className="h-full rounded-full bg-skyaccent transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <AppSelect
          value={category}
          onChange={val => setCategory(val as ChecklistCategory)}
          className="h-10 sm:w-32"
          options={Object.entries(CHECKLIST_META).map(([k, v]) => ({
            value: k as ChecklistCategory,
            label: v.label,
          }))}
        />
        <AppInput
          value={title}
          onChange={e => setTitle(e.target.value)}
          onPressEnter={handleSubmit}
          placeholder="添加要带的物品，例如：护照、充电宝、晴雨伞..."
          wrapperClassName="h-10 flex-1"
        />
        <button
          type="button"
          disabled={adding || !title.trim()}
          onClick={handleSubmit}
          className="h-10 d-btn-black shrink-0 px-4 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>添加</span>
        </button>
      </div>

      <div className="mt-4 divide-y divide-border">
        {items.length === 0
          ? (
              <div className="py-10 text-center text-sm text-muted">
                清单还是空的，把出发必备物品记下来吧。
              </div>
            )
          : items.map((item) => {
              const cMeta = CHECKLIST_META[item.category] ?? CHECKLIST_META.essentials
              if (editingId === item.id) {
                return (
                  <div key={item.id} className="py-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <AppSelect
                        value={editCategory}
                        disabled={saving}
                        onChange={val => setEditCategory(val as ChecklistCategory)}
                        className="h-9.5 sm:w-32"
                        options={Object.entries(CHECKLIST_META).map(([k, v]) => ({
                          value: k as ChecklistCategory,
                          label: v.label,
                        }))}
                      />
                      <AppInput
                        autoFocus
                        disabled={saving}
                        maxLength={120}
                        value={editTitle}
                        onChange={e => setEditTitle(e.target.value)}
                        onPressEnter={() => handleSaveEdit(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault()
                            cancelEdit()
                          }
                        }}
                        placeholder="清单项名称"
                        wrapperClassName="h-9.5 flex-1"
                      />
                      <div className="flex shrink-0 items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={saving || !editTitle.trim()}
                          onClick={() => handleSaveEdit(item)}
                          className="h-9.5 d-btn-black shrink-0 px-3.5 text-xs font-semibold"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{saving ? '保存中...' : '保存'}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="取消编辑"
                          disabled={saving}
                          onClick={cancelEdit}
                          className="h-9.5 w-9.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-transparent text-subtle transition hover:bg-soft hover:text-ink disabled:opacity-50"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              }
              return (
                <div
                  key={item.id}
                  onClick={() => onToggle(item.id, item.isDone)}
                  className="group flex cursor-pointer items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex flex-1 items-center gap-3">
                    <span
                      className={`h-5 w-5 flex shrink-0 items-center justify-center border-[1.5px] rounded-full border-solid transition-all duration-200 ${
                        item.isDone
                          ? 'border-obsidian bg-obsidian text-white scale-105'
                          : 'border-[#B5BAC4] bg-surface group-hover:border-ink'
                      }`}
                    >
                      {item.isDone && <Check className="tm-pop h-3 w-3 stroke-[3]" />}
                    </span>
                    <span
                      className={`truncate text-sm transition-colors duration-200 ${
                        item.isDone ? 'text-subtle line-through' : 'text-ink font-medium'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="shrink-0 rounded-full bg-soft px-2.5 py-0.5 text-[11px] text-muted font-medium">
                      {cMeta.label}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label="编辑清单项"
                      disabled={saving}
                      onClick={(e) => {
                        e.stopPropagation()
                        startEdit(item)
                      }}
                      className="h-7.5 w-7.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-md bg-transparent text-subtle transition hover:bg-soft hover:text-ink focus:opacity-100 disabled:cursor-not-allowed disabled:opacity-40 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="删除清单项"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDelete(item.id)
                      }}
                      className="h-7.5 w-7.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-md bg-transparent text-subtle transition hover:bg-soft hover:text-[#DC2626] focus:opacity-100 disabled:cursor-not-allowed disabled:opacity-40 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
      </div>
    </div>
  )
}
