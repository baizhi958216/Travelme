import { X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface SheetModalProps {
  title: string
  mutedTitle?: string
  subtitle?: string
  onClose: () => void
  maxWidth?: number
  footer?: React.ReactNode
  children: React.ReactNode
}

export function SheetModal({
  title,
  mutedTitle,
  subtitle,
  onClose,
  maxWidth = 480,
  footer,
  children,
}: SheetModalProps) {
  const [closing, setClosing] = useState(false)

  const requestClose = useCallback(() => {
    if (closing)
      return
    setClosing(true)
    window.setTimeout(() => {
      onClose()
    }, 180)
  }, [closing, onClose])

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape')
        requestClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [requestClose])

  const fullTitle = mutedTitle ? `${title}${mutedTitle}` : title

  return createPortal(
    <div
      className={`fixed inset-0 z-1000 flex items-end justify-center bg-black/38 p-0 backdrop-blur-[4px] sm:items-center sm:p-4 ${
        closing ? 'tm-backdrop-exit' : 'tm-backdrop-enter'
      }`}
      onClick={requestClose}
    >
      <div
        style={{ maxWidth }}
        onClick={e => e.stopPropagation()}
        className={`tm-sheet-surface max-h-[92dvh] w-full flex flex-col overflow-hidden border border-black/[0.05] rounded-t-[28px] bg-surface shadow-[0_24px_60px_-16px_rgba(20,21,24,0.32)] sm:rounded-[28px] ${
          closing ? 'tm-sheet-exit' : 'tm-sheet-enter'
        }`}
      >
        <div className="tm-sheet-grabber" aria-hidden="true" />
        {/* Clean Editorial Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/80 px-6 py-4.5">
          <div>
            <h2 className="m-0 text-lg text-ink font-semibold leading-snug tracking-[-0.02em]">
              {fullTitle}
            </h2>
            {subtitle && (
              <p className="mb-0 mt-1 text-xs text-muted">{subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={requestClose}
            aria-label="关闭"
            className="h-8.5 w-8.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-soft/75 text-muted transition-all active:scale-92 hover:bg-soft hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="no-scrollbar flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {/* Bottom Action Bar */}
        {footer && (
          <div className="safe-bottom border-t border-border/80 bg-canvas/55 px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
