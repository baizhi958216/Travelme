import { Check, ChevronDown, Eye, EyeOff, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export interface SelectOption<T extends string = string> {
  value: T
  label: string
}

interface AppSelectProps<T extends string = string> {
  value: T
  onChange: (value: T) => void
  options: Array<SelectOption<T>>
  placeholder?: string
  showSearch?: boolean
  inline?: boolean
  className?: string
  disabled?: boolean
}

export function AppSelect<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = '请选择',
  showSearch = false,
  inline = false,
  className = '',
  disabled = false,
}: AppSelectProps<T>) {
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [query, setQuery] = useState('')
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

  const selected = useMemo(() => options.find(o => o.value === value), [options, value])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q)
      return options
    return options.filter(o => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
  }, [options, query])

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

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (open) {
            closeMenu()
          }
          else {
            setOpen(true)
            setQuery('')
          }
        }}
        className={
          inline
            ? 'h-full w-full flex cursor-pointer items-center justify-between gap-2 border-0 bg-transparent p-0 text-left text-sm text-ink font-semibold outline-none disabled:opacity-50'
            : 'tm-glass-input h-full min-h-9.5 w-full flex cursor-pointer items-center justify-between gap-2 border border-border rounded-[14px] bg-surface px-3 text-left text-sm text-ink font-medium outline-none transition focus:border-obsidian disabled:opacity-50'
        }
      >
        <span className={`truncate ${selected ? 'text-ink' : 'text-subtle'}`}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-subtle transition-transform duration-200 ${open && !closing ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`tm-sheet-surface absolute left-0 right-0 top-[calc(100%+6px)] z-1050 max-h-60 flex flex-col overflow-hidden border border-black/[0.06] rounded-[18px] bg-surface p-1.5 shadow-[0_14px_34px_-12px_rgba(20,21,24,0.16)] ${
            closing ? 'tm-popover-exit' : 'tm-popover-enter'
          }`}
        >
          {showSearch && (
            <div className="relative mb-1.5 shrink-0">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 text-subtle -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="搜索选项..."
                autoFocus
                className="h-8.5 w-full border border-border/80 rounded-xl bg-canvas pl-8 pr-2.5 text-xs text-ink outline-none focus:border-obsidian/40"
              />
            </div>
          )}

          <div className="no-scrollbar flex-1 overflow-y-auto">
            {filtered.length === 0
              ? (
                  <div className="py-4 text-center text-xs text-subtle">无匹配选项</div>
                )
              : filtered.map((opt) => {
                  const active = opt.value === value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        onChange(opt.value)
                        closeMenu()
                      }}
                      className={`w-full flex cursor-pointer items-center justify-between gap-2 border-0 rounded-[11px] px-3 py-2 text-left text-xs transition ${
                        active
                          ? 'bg-obsidian text-white font-semibold'
                          : 'bg-transparent text-ink hover:bg-soft'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  )
                })}
          </div>
        </div>
      )}
    </div>
  )
}

interface AppInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  prefix?: React.ReactNode
  onPressEnter?: () => void
  wrapperClassName?: string
}

export function AppInput({
  prefix,
  onPressEnter,
  wrapperClassName = '',
  className = '',
  onKeyDown,
  ...rest
}: AppInputProps) {
  return (
    <div className={`tm-glass-input flex items-center gap-2 border border-border rounded-[14px] bg-surface px-3.5 transition focus-within:border-obsidian focus-within:shadow-[0_0_0_3px_rgba(20,21,24,0.06)] ${wrapperClassName}`}>
      {prefix && <span className="flex shrink-0 items-center text-subtle">{prefix}</span>}
      <input
        {...rest}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onPressEnter) {
            e.preventDefault()
            onPressEnter()
          }
          onKeyDown?.(e)
        }}
        className={`h-full min-h-9.5 w-full flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-subtle ${className}`}
      />
    </div>
  )
}

const IOS_TEXT_SECURITY_SUPPORTED = (() => {
  if (typeof navigator === 'undefined' || typeof CSS === 'undefined' || typeof CSS.supports !== 'function')
    return false
  const ua = navigator.userAgent
  const isIOS = /iP(?:hone|ad|od)/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
  return isIOS && CSS.supports('-webkit-text-security', 'disc')
})()

export function AppPasswordInput({
  prefix,
  wrapperClassName = '',
  className = '',
  ...rest
}: Omit<AppInputProps, 'type' | 'onPressEnter'>) {
  const [visible, setVisible] = useState(false)
  const maskWithoutSecureField = !visible && IOS_TEXT_SECURITY_SUPPORTED
  return (
    <div className={`tm-glass-input flex items-center gap-2 border border-border rounded-[14px] bg-surface px-3.5 transition focus-within:border-obsidian focus-within:shadow-[0_0_0_3px_rgba(20,21,24,0.06)] ${wrapperClassName}`}>
      {prefix && <span className="flex shrink-0 items-center text-subtle">{prefix}</span>}
      <input
        {...rest}
        type={visible || maskWithoutSecureField ? 'text' : 'password'}
        autoComplete={maskWithoutSecureField ? 'off' : rest.autoComplete}
        autoCapitalize={maskWithoutSecureField ? 'none' : rest.autoCapitalize}
        autoCorrect={maskWithoutSecureField ? 'off' : rest.autoCorrect}
        spellCheck={maskWithoutSecureField ? false : rest.spellCheck}
        className={`h-full min-h-9.5 w-full flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-subtle ${maskWithoutSecureField ? '[-webkit-text-security:disc]' : ''} ${className}`}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={visible ? '隐藏密码' : '显示密码'}
        onClick={() => setVisible(v => !v)}
        className="flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0.5 text-subtle hover:text-ink"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}

interface AppInputNumberProps {
  value: number | null
  onChange: (value: number | null) => void
  min?: number
  step?: number
  placeholder?: string
  prefix?: React.ReactNode
  inline?: boolean
  className?: string
}

export function AppInputNumber({
  value,
  onChange,
  min,
  step,
  placeholder,
  prefix,
  inline = false,
  className = '',
}: AppInputNumberProps) {
  return (
    <div
      className={
        inline
          ? `flex items-center gap-1.5 ${className}`
          : `tm-glass-input flex items-center gap-1.5 border border-border rounded-[14px] bg-surface px-3 transition focus-within:border-obsidian focus-within:shadow-[0_0_0_3px_rgba(20,21,24,0.06)] ${className}`
      }
    >
      {prefix && <span className="shrink-0 text-xs text-muted font-semibold">{prefix}</span>}
      <input
        type="number"
        inputMode="decimal"
        min={min}
        step={step}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => {
          const raw = e.target.value
          if (raw === '') {
            onChange(null)
            return
          }
          const num = Number(raw)
          if (Number.isFinite(num))
            onChange(num)
        }}
        className="h-full min-h-9.5 w-full flex-1 border-0 bg-transparent p-0 text-sm text-ink font-medium tabular-nums outline-none placeholder:text-subtle"
      />
    </div>
  )
}
