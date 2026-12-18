import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { createContext, use, useCallback, useMemo, useRef, useState } from 'react'

type ToastType = 'success' | 'info' | 'warning' | 'error'

interface ToastItem {
  id: number
  type: ToastType
  content: string
  leaving?: boolean
}

export interface ConfirmOptions {
  title: string
  content?: React.ReactNode
  okText?: string
  cancelText?: string
  okDanger?: boolean
  onOk: () => void | Promise<void>
}

interface FeedbackContextValue {
  message: {
    success: (content: string) => void
    info: (content: string) => void
    warning: (content: string) => void
    error: (content: string) => void
  }
  modal: {
    confirm: (options: ConfirmOptions) => void
  }
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null)

const TOAST_META: Record<ToastType, { icon: typeof Info, color: string }> = {
  success: { icon: CheckCircle2, color: 'text-[#16A34A]' },
  info: { icon: Info, color: 'text-skyaccent' },
  warning: { icon: TriangleAlert, color: 'text-[#EA580C]' },
  error: { icon: AlertCircle, color: 'text-[#DC2626]' },
}

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null)
  const [confirmClosing, setConfirmClosing] = useState(false)
  const [confirmLoading, setConfirmLoading] = useState(false)
  const nextId = useRef(1)

  const closeConfirm = useCallback(() => {
    if (confirmClosing)
      return
    setConfirmClosing(true)
    window.setTimeout(() => {
      setConfirmState(null)
      setConfirmClosing(false)
    }, 170)
  }, [confirmClosing])

  const pushToast = useCallback((type: ToastType, content: string) => {
    const id = nextId.current++
    setToasts(prev => [...prev.slice(-3), { id, type, content }])
    window.setTimeout(() => {
      setToasts(prev => prev.map(t => (t.id === id ? { ...t, leaving: true } : t)))
      window.setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id))
      }, 180)
    }, 2600)
  }, [])

  const message = useMemo(() => ({
    success: (content: string) => pushToast('success', content),
    info: (content: string) => pushToast('info', content),
    warning: (content: string) => pushToast('warning', content),
    error: (content: string) => pushToast('error', content),
  }), [pushToast])

  const modal = useMemo(() => ({
    confirm: (options: ConfirmOptions) => {
      setConfirmLoading(false)
      setConfirmClosing(false)
      setConfirmState(options)
    },
  }), [])

  const value = useMemo(() => ({ message, modal }), [message, modal])

  async function handleConfirmOk() {
    if (!confirmState)
      return
    setConfirmLoading(true)
    try {
      await confirmState.onOk()
      closeConfirm()
    }
    catch (err) {
      pushToast('error', err instanceof Error ? err.message : '操作失败')
    }
    finally {
      setConfirmLoading(false)
    }
  }

  return (
    <FeedbackContext value={value}>
      {children}

      {/* Floating capsule toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="safe-top-bar pointer-events-none fixed left-0 right-0 top-0 z-1200 flex flex-col items-center gap-2 px-4"
        >
          {toasts.map((toast) => {
            const meta = TOAST_META[toast.type]
            const Icon = meta.icon
            return (
              <div
                key={toast.id}
                className={`tm-sheet-surface pointer-events-auto max-w-full inline-flex items-center gap-2 border border-black/[0.06] rounded-full bg-surface/95 px-4 py-2.5 text-xs text-ink font-medium shadow-[0_10px_28px_-10px_rgba(20,21,24,0.18)] backdrop-blur-md ${
                  toast.leaving ? 'tm-toast-exit' : 'tm-toast-enter'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${meta.color}`} />
                <span className="truncate">{toast.content}</span>
              </div>
            )
          })}
        </div>
      )}

      {/* Centered confirm dialog */}
      {confirmState && (
        <div
          className={`fixed inset-0 z-1100 flex items-center justify-center bg-black/35 p-5 backdrop-blur-[4px] ${
            confirmClosing ? 'tm-backdrop-exit' : 'tm-backdrop-enter'
          }`}
          onClick={() => !confirmLoading && closeConfirm()}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            onClick={e => e.stopPropagation()}
            className={`tm-sheet-surface max-w-360px w-full border border-black/[0.06] rounded-[26px] bg-surface p-6 shadow-[0_20px_50px_-16px_rgba(20,21,24,0.24)] ${
              confirmClosing ? 'tm-dialog-exit' : 'tm-dialog-enter'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="m-0 text-base text-ink font-semibold leading-snug tracking-[-0.015em]">
                {confirmState.title}
              </h3>
              <button
                type="button"
                aria-label="关闭"
                disabled={confirmLoading}
                onClick={closeConfirm}
                className="h-7 w-7 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-soft/70 text-muted transition hover:bg-soft hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {confirmState.content && (
              <div className="mt-2.5 text-sm text-muted leading-relaxed">
                {confirmState.content}
              </div>
            )}
            <div className="mt-6 flex items-center gap-2.5">
              <button
                type="button"
                disabled={confirmLoading}
                onClick={closeConfirm}
                className="h-10.5 d-btn-white flex-1 text-xs font-semibold"
              >
                {confirmState.cancelText || '取消'}
              </button>
              <button
                type="button"
                disabled={confirmLoading}
                onClick={handleConfirmOk}
                className={`h-10.5 flex-1 cursor-pointer border-0 rounded-full text-xs text-white font-semibold transition active:scale-96 disabled:opacity-45 ${
                  confirmState.okDanger
                    ? 'bg-[#DC2626] shadow-[0_4px_14px_-4px_rgba(220,38,38,0.38)] hover:bg-[#B91C1C]'
                    : 'bg-obsidian shadow-[0_4px_14px_-4px_rgba(20,21,24,0.24)] hover:bg-obsidian-hover'
                }`}
              >
                {confirmLoading ? '处理中...' : (confirmState.okText || '确认')}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext>
  )
}

export function useFeedback(): FeedbackContextValue {
  const ctx = use(FeedbackContext)
  if (!ctx)
    throw new Error('useFeedback must be used within FeedbackProvider')
  return ctx
}
