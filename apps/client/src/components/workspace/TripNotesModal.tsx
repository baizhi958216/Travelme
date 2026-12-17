import { Copy, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SheetModal } from '../ui/SheetModal'

interface TripNotesModalProps {
  memo: string
  canEdit: boolean
  onClose: () => void
  onSave: (memo: string) => Promise<void>
  onCopy: (text: string, label: string) => void
}

export function TripNotesModal({
  memo,
  canEdit,
  onClose,
  onSave,
  onCopy,
}: TripNotesModalProps) {
  const [draft, setDraft] = useState(memo)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setDraft(memo)
  }, [memo])

  const dirty = draft !== memo

  async function handleSubmit() {
    if (!canEdit || !dirty) {
      onClose()
      return
    }
    setSaving(true)
    try {
      await onSave(draft)
      onClose()
    }
    finally {
      setSaving(false)
    }
  }

  return (
    <SheetModal
      title="行前"
      mutedTitle="备忘录"
      subtitle="仅行程成员可见，用于收纳酒店地址、入住信息、交通卡与注意事项"
      onClose={onClose}
      maxWidth={560}
      footer={(
        <div className="flex items-center gap-2.5">
          {draft.trim() && (
            <button
              type="button"
              onClick={() => onCopy(draft.trim(), '行前备忘')}
              className="h-11 d-btn-white shrink-0 px-4 text-sm ring-1 ring-border"
            >
              <Copy className="h-4 w-4" />
              <span>复制</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="h-11 d-btn-black flex-1 text-sm"
          >
            {saving ? '正在保存...' : (canEdit && dirty ? '保存备忘' : '完成')}
          </button>
        </div>
      )}
    >
      <div className="d-card p-4">
        <div className="mb-2 flex items-center gap-2 text-xs text-muted font-medium">
          <FileText className="h-3.5 w-3.5 text-subtle" />
          <span>住宿、交通与重要提醒</span>
        </div>
        {canEdit
          ? (
              <textarea
                rows={10}
                maxLength={4000}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder="例如：酒店名称与地址、入住退房时间、西瓜卡/交通券提醒、紧急联系人..."
                className="w-full resize-y border-0 rounded-xl bg-canvas/70 p-3 text-sm text-ink leading-relaxed outline-none transition focus:bg-canvas placeholder:text-subtle"
              />
            )
          : (
              <div className="whitespace-pre-wrap text-sm text-ink leading-relaxed">
                {memo || '暂无行前备忘'}
              </div>
            )}
      </div>
    </SheetModal>
  )
}
