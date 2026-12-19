import { useCallback, useEffect, useRef, useState } from 'react'

export interface DropdownMenuItem {
  key: string
  label: React.ReactNode
  onClick: () => void
}

interface AppDropdownProps {
  items: DropdownMenuItem[]
  children: React.ReactNode
  align?: 'center' | 'start' | 'end'
}

export function AppDropdown({ items, children, align = 'center' }: AppDropdownProps) {
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  const closeMenu = useCallback(() => {
    if (!open || closing)
      return
    setClosing(true)
    window.setTimeout(() => {
      setOpen(false)
      setClosing(false)
    }, 140)
  }, [open, closing])

  useEffect(() => {
    if (!open)
      return
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node))
        closeMenu()
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape')
        closeMenu()
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, closeMenu])

  const alignClass = align === 'start'
    ? 'left-0'
    : align === 'end'
      ? 'right-0'
      : 'left-1/2 -translate-x-1/2'

  return (
    <div ref={rootRef} className="relative inline-flex">
      <div
        onClick={() => {
          if (open)
            closeMenu()
          else
            setOpen(true)
        }}
        className="inline-flex"
      >
        {children}
      </div>
      {open && (
        <div className={`absolute top-[calc(100%+8px)] z-1050 ${alignClass}`}>
          <div
            className={`tm-sheet-surface max-h-64 min-w-56 overflow-y-auto border border-black/[0.06] rounded-[18px] bg-surface p-1.5 shadow-[0_14px_34px_-12px_rgba(20,21,24,0.16)] ${
              closing ? 'tm-popover-exit' : 'tm-popover-enter'
            }`}
          >
            {items.map(item => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  closeMenu()
                  item.onClick()
                }}
                className="w-full flex cursor-pointer items-center whitespace-nowrap border-0 rounded-[11px] bg-transparent px-3 py-2 text-left text-xs text-ink font-medium transition hover:bg-soft"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

interface AppPopconfirmProps {
  title: string
  okText?: string
  cancelText?: string
  danger?: boolean
  onConfirm: () => void | Promise<void>
  children: React.ReactNode
}

export function AppPopconfirm({
  title,
  okText = '确认',
  cancelText = '取消',
  danger = false,
  onConfirm,
  children,
}: AppPopconfirmProps) {
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [loading, setLoading] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  const closePop = useCallback(() => {
    if (!open || closing || loading)
      return
    setClosing(true)
    window.setTimeout(() => {
      setOpen(false)
      setClosing(false)
    }, 140)
  }, [open, closing, loading])

  useEffect(() => {
    if (!open)
      return
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node))
        closePop()
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape')
        closePop()
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, closePop])

  async function handleOk() {
    setLoading(true)
    try {
      await onConfirm()
      setClosing(true)
      window.setTimeout(() => {
        setOpen(false)
        setClosing(false)
      }, 140)
    }
    finally {
      setLoading(false)
    }
  }

  return (
    <div ref={rootRef} className="relative inline-flex">
      <div
        className="inline-flex"
        onClick={(e) => {
          e.stopPropagation()
          if (open)
            closePop()
          else
            setOpen(true)
        }}
      >
        {children}
      </div>
      {open && (
        <div
          onClick={e => e.stopPropagation()}
          className={`tm-sheet-surface absolute bottom-[calc(100%+8px)] right-0 z-1050 w-52 border border-black/[0.06] rounded-[18px] bg-surface p-3.5 shadow-[0_14px_34px_-12px_rgba(20,21,24,0.18)] ${
            closing ? 'tm-popover-exit' : 'tm-popover-enter'
          }`}
        >
          <div className="text-xs text-ink font-semibold leading-snug">{title}</div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={closePop}
              className="h-7.5 cursor-pointer border border-border rounded-full bg-surface px-3 text-[11px] text-ink font-medium transition hover:bg-soft"
            >
              {cancelText}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleOk}
              className={`h-7.5 cursor-pointer border-0 rounded-full px-3 text-[11px] text-white font-semibold transition active:scale-95 ${
                danger ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-obsidian hover:bg-obsidian-hover'
              }`}
            >
              {loading ? '...' : okText}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
