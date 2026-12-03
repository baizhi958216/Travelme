import { Users, X } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../lib/api'

interface JoinTripModalProps {
  initialCode?: string
  onClose: () => void
  onJoined: (tripId: string) => void
}

export function JoinTripModal({ initialCode = '', onClose, onJoined }: JoinTripModalProps) {
  const [code, setCode] = useState(initialCode)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await api.joinTrip(code)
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
    <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4">
      <div className="max-w-380px w-full border border-border rounded-3xl bg-surface p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="m-0 inline-flex items-center gap-1.5 text-base text-ink font-extrabold">
            <Users className="h-4 w-4 text-sage-dark" />
            加入行程
          </h3>
          <button type="button" onClick={onClose} className="h-8 w-8 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            required
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            placeholder="输入 8 位邀请码"
            className="input-soft text-center text-base tracking-widest font-mono uppercase"
          />
          {error && (
            <div className="rounded-xl bg-sakura-soft px-3 py-2 text-xs text-sakura-dark">{error}</div>
          )}
          <button type="submit" disabled={submitting} className="w-full btn-primary py-2.5">
            {submitting ? '加入中...' : '加入'}
          </button>
        </form>
      </div>
    </div>
  )
}
