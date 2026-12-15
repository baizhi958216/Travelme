import { useState } from 'react'
import { api } from '../../lib/api'
import { SheetModal } from '../ui/SheetModal'

interface JoinTripModalProps {
  initialCode?: string
  onClose: () => void
  onJoined: (tripId: string) => void
}

export function JoinTripModal({ initialCode = '', onClose, onJoined }: JoinTripModalProps) {
  const [code, setCode] = useState(initialCode)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit() {
    const clean = code.trim().toUpperCase()
    if (!clean) {
      setError('请输入行程邀请码')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const res = await api.joinTrip(clean)
      onJoined(res.trip.id)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '加入失败')
    }
    finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetModal
      title="加入同行行程"
      subtitle="输入朋友分享的邀请码，加入后即可共同编辑路书与分摊账单"
      onClose={onClose}
      maxWidth={400}
      footer={(
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9.5 d-btn-white px-4 text-xs">
            取消
          </button>
          <button
            type="button"
            disabled={submitting || !code.trim()}
            onClick={handleSubmit}
            className="h-9.5 d-btn-black px-5 text-xs font-semibold"
          >
            {submitting ? '正在加入...' : '加入行程'}
          </button>
        </div>
      )}
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="border border-[#FECACA] rounded-lg bg-[#FEF2F2] px-3.5 py-2 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs text-ink font-medium">行程邀请码</label>
          <input
            type="text"
            autoFocus
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter')
                handleSubmit()
            }}
            placeholder="例如：9A8982D9"
            className="h-11 w-full border border-border rounded-lg border-solid bg-surface px-3.5 text-base text-ink font-bold tracking-[0.2em] font-mono uppercase outline-none transition focus:border-ink placeholder:text-subtle/70 placeholder:font-normal placeholder:tracking-normal"
          />
        </div>
      </div>
    </SheetModal>
  )
}
