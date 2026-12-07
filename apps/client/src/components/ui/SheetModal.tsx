import { X } from 'lucide-react'
import { useEffect } from 'react'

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
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape')
        onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-1000 flex items-end justify-center bg-black/32 p-0 backdrop-blur-[5px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        style={{ maxWidth }}
        onClick={e => e.stopPropagation()}
        className="max-h-[92dvh] w-full flex flex-col overflow-hidden rounded-t-[28px] bg-[#F4F5F7] shadow-[0_32px_80px_-16px_rgba(17,17,17,0.32)] ring-1 ring-black/[0.06] sm:rounded-[28px]"
      >
        {/* Top Bar (Shot 3 Trip details style) */}
        <div className="flex items-start justify-between gap-3 px-6 pb-3 pt-5">
          <div>
            <h2 className="m-0 text-[24px] font-bold leading-tight tracking-tight">
              <span className="text-ink">{title}</span>
              {mutedTitle && (
                <span className="ml-1.5 text-subtle font-normal">{mutedTitle}</span>
              )}
            </h2>
            {subtitle && (
              <p className="mb-0 mt-1 text-xs text-muted">{subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="h-9 w-9 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-surface text-ink shadow-[0_2px_8px_rgba(17,17,17,0.07)] transition active:scale-95 hover:bg-soft"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="no-scrollbar flex-1 overflow-y-auto px-6 pb-4 pt-1">
          {children}
        </div>

        {/* Bottom Full-Width Action Bar */}
        {footer && (
          <div className="safe-bottom px-6 pb-5 pt-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
