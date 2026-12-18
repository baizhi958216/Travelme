import { X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface DrawerProps {
  open: boolean
  onClose: () => void
  placement?: 'right' | 'bottom'
  title?: React.ReactNode
  closable?: boolean
  width?: number
  height?: string | number
  bodyClassName?: string
  children: React.ReactNode
}

export function Drawer({
  open,
  onClose,
  placement = 'right',
  title,
  closable = true,
  width = 400,
  height = '84dvh',
  bodyClassName = 'p-5',
  children,
}: DrawerProps) {
  const [closing, setClosing] = useState(false)

  const requestClose = useCallback(() => {
    if (closing)
      return
    setClosing(true)
    window.setTimeout(() => {
      setClosing(false)
      onClose()
    }, 200)
  }, [closing, onClose])

  useEffect(() => {
    if (!open)
      return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape')
        requestClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, requestClose])

  if (!open)
    return null

  const isBottom = placement === 'bottom'

  return createPortal(
    <div
      className={`fixed inset-0 z-1000 flex bg-black/35 backdrop-blur-[4px] ${
        isBottom ? 'items-end justify-center' : 'justify-end'
      }  ${closing ? 'tm-backdrop-exit' : 'tm-backdrop-enter'}`}
      onClick={requestClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
        style={isBottom ? { height } : { width, maxWidth: '100vw' }}
        className={`tm-sheet-surface flex flex-col overflow-hidden bg-surface shadow-[0_20px_50px_-16px_rgba(20,21,24,0.22)] ${
          isBottom
            ? `w-full rounded-t-[26px] ${closing ? 'tm-sheet-exit' : 'tm-sheet-enter'}`
            : `h-full ${closing ? 'tm-drawer-right-exit' : 'tm-drawer-right-enter'}`
        }`}
      >
        {isBottom && <div className="tm-sheet-grabber" aria-hidden="true" />}

        {(title || closable) && (
          <div className="safe-top-bar flex shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-surface/80 px-5 pb-4">
            <div className="min-w-0 flex-1">{title}</div>
            {closable && (
              <button
                type="button"
                aria-label="关闭"
                onClick={requestClose}
                className="h-8.5 w-8.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-soft/75 text-muted transition hover:bg-soft hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        <div className={`min-h-0 flex flex-1 flex-col overflow-y-auto ${bodyClassName}`}>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
