import { KeyRound } from 'lucide-react'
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
      setError('请输入 8 位行程邀请码')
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
      title="加入"
      mutedTitle="同行行程"
      subtitle="输入朋友分享的 8 位邀请码，加入后实时同步日程与账本"
      onClose={onClose}
      maxWidth={400}
      footer={(
        <button
          type="button"
          disabled={submitting || !code.trim()}
          onClick={handleSubmit}
          className="h-12.5 w-full d-btn-black text-[15px]"
        >
          {submitting ? '正在加入...' : '立即加入'}
        </button>
      )}
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div className="rounded-2xl bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3.5 d-row py-4">
          <span className="h-10 w-10 flex shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <KeyRound className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-subtle font-medium">8 位行程邀请码</div>
            <input
              type="text"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter')
                  handleSubmit()
              }}
              placeholder="例如：9A8982D9"
              className="mt-0.5 w-full border-0 bg-transparent p-0 text-lg text-ink font-bold tracking-[0.2em] font-mono uppercase outline-none placeholder:text-subtle/60 placeholder:font-normal placeholder:tracking-normal"
            />
          </div>
        </div>
      </div>
    </SheetModal>
  )
}
