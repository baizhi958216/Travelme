import type { ItineraryItemDTO } from '@travelme/shared'
import { Drawer } from 'antd'
import {
  AlertCircle,
  ArrowUp,
  Check,
  CheckCircle2,
  FileText,
  Info,
  MessageSquare,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../../lib/api'

interface AiDrawerProps {
  tripId: string
  destination: string
  onClose: () => void
  onItemsAdded: (items: ItineraryItemDTO[], replaced: boolean) => void
}

type AiMode = 'generate' | 'parse' | 'chat'

const AI_MODES: Array<{ key: AiMode, label: string, icon: typeof SlidersHorizontal }> = [
  { key: 'generate', label: '智能排程', icon: SlidersHorizontal },
  { key: 'parse', label: '票据导入', icon: FileText },
  { key: 'chat', label: '出行问答', icon: MessageSquare },
]

const PACE_OPTIONS: Array<{ value: 'relaxed' | 'balanced' | 'packed', label: string, desc: string }> = [
  { value: 'relaxed', label: '轻松慢游', desc: '每日 2–3 站' },
  { value: 'balanced', label: '张弛有度', desc: '每日 3–4 站' },
  { value: 'packed', label: '充实打卡', desc: '每日 5 站+' },
]

const QUICK_PREFERENCES = [
  '地道美食',
  '减少折返',
  '小众出片',
  '咖啡漫步',
  '文化地标',
  '亲子友好',
]

const QUICK_QUESTIONS = [
  '当地交通卡怎么买最划算？',
  '推荐 3 家本地人常去的餐厅',
  '行程有哪些顺路或避坑建议？',
]

export function AiDrawer({ tripId, destination, onClose, onItemsAdded }: AiDrawerProps) {
  const [mode, setMode] = useState<AiMode>('generate')
  const [aiEnabled, setAiEnabled] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [pace, setPace] = useState<'relaxed' | 'balanced' | 'packed'>('balanced')
  const [preferences, setPreferences] = useState('')
  const [replaceExisting, setReplaceExisting] = useState(false)

  const [bookingText, setBookingText] = useState('')

  const [chatInput, setChatInput] = useState('')
  const [messages, setMessages] = useState<Array<{ id: string, role: 'user' | 'assistant', content: string }>>([])

  useEffect(() => {
    api.aiStatus()
      .then((res) => {
        setAiEnabled(res.enabled)
      })
      .catch(() => {})
  }, [])

  function toggleQuickPref(tag: string) {
    setPreferences((prev) => {
      const trimmed = prev.trim()
      if (!trimmed)
        return tag
      if (trimmed.includes(tag))
        return trimmed
      return `${trimmed}，${tag}`
    })
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    setLoading(true)
    try {
      const res = await api.aiGenerateItinerary(tripId, { preferences, pace, replaceExisting })
      onItemsAdded(res.items, replaceExisting)
      setSuccessMsg(`已生成 ${res.items.length} 项安排并同步到行程`)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '生成失败')
    }
    finally {
      setLoading(false)
    }
  }

  async function handleParse(e: React.FormEvent) {
    e.preventDefault()
    if (!bookingText.trim())
      return
    setError('')
    setSuccessMsg('')
    setLoading(true)
    try {
      const res = await api.aiParseBooking(tripId, bookingText.trim())
      onItemsAdded(res.items, false)
      setBookingText('')
      setSuccessMsg(`已解析并添加 ${res.items.length} 项安排到日程`)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '解析失败')
    }
    finally {
      setLoading(false)
    }
  }

  async function handleSendChat(customText?: string) {
    const text = (customText ?? chatInput).trim()
    if (!text || loading || !aiEnabled)
      return
    setError('')
    const nextHistory = [...messages, { id: crypto.randomUUID(), role: 'user' as const, content: text }]
    setMessages(nextHistory)
    setChatInput('')
    setLoading(true)
    try {
      const historyPayload = messages.slice(-8).map(({ role, content }) => ({ role, content }))
      const res = await api.aiChat(tripId, { message: text, history: historyPayload })
      setMessages(prev => [...prev, { id: crypto.randomUUID(), role: 'assistant', content: res.reply }])
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '请求失败')
    }
    finally {
      setLoading(false)
    }
  }

  return (
    <Drawer
      open
      title={(
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-skyaccent-soft text-skyaccent">
            <Sparkles className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[17px] text-ink font-semibold leading-tight font-serif">AI 行程助手</div>
            <div className="mt-0.5 truncate text-xs text-muted font-normal">{destination}</div>
          </div>
        </div>
      )}
      placement="right"
      size="default"
      onClose={onClose}
      destroyOnHidden
    >
      <div className="h-full flex flex-col gap-5">
        {!aiEnabled && (
          <div className="flex items-start gap-2.5 border border-[#FDE68A]/80 rounded-2xl border-solid bg-[#FFFBEB] px-3.5 py-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
            <div className="min-w-0 text-xs leading-relaxed">
              <div className="text-[#92400E] font-semibold">智能行程助手暂未开启</div>
              <div className="mt-0.5 text-[#B45309]">请联系管理员在服务端完成配置后使用。</div>
            </div>
          </div>
        )}

        {/* Sliding Pill Segmented Mode Switch */}
        <div className="relative grid grid-cols-3 rounded-full bg-soft p-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-full bg-surface shadow-[0_2px_10px_-3px_rgba(20,21,24,0.14)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translateX(${mode === 'generate' ? '0%' : mode === 'parse' ? '100%' : '200%'})`,
            }}
          />
          {AI_MODES.map((m) => {
            const Icon = m.icon
            const active = mode === m.key
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setMode(m.key)
                  setError('')
                  setSuccessMsg('')
                }}
                className={`relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 border-0 rounded-full bg-transparent py-2 text-xs font-semibold transition-colors duration-200 ${
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            )
          })}
        </div>

        {mode === 'generate' && (
          <form key="ai-generate" onSubmit={handleGenerate} className="tm-tab-enter flex flex-col gap-5">
            {/* Pace Selector */}
            <div>
              <div className="mb-2.5 text-xs text-muted font-semibold">行程节奏</div>
              <div className="grid grid-cols-3 gap-2.5">
                {PACE_OPTIONS.map((opt) => {
                  const active = pace === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPace(opt.value)}
                      className={`cursor-pointer border rounded-2xl border-solid px-2.5 py-3 text-center transition-all ${
                        active
                          ? 'border-obsidian bg-obsidian text-white shadow-[0_8px_20px_-8px_rgba(20,21,24,0.42)]'
                          : 'border-border bg-canvas/55 text-ink hover:bg-soft/75'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className={`mt-1 text-[10px] tabular-nums ${active ? 'text-white/75' : 'text-muted'}`}>
                        {opt.desc}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Preferences with Quick Chips */}
            <div>
              <div className="mb-2 text-xs text-muted font-semibold">出行偏好</div>
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {QUICK_PREFERENCES.map((tag) => {
                  const added = preferences.includes(tag)
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleQuickPref(tag)}
                      className={`cursor-pointer border rounded-full border-solid px-3 py-1 text-[11px] font-medium transition-all ${
                        added
                          ? 'border-skyaccent/40 bg-skyaccent-soft text-skyaccent'
                          : 'border-border bg-surface text-muted hover:border-ink/25 hover:text-ink'
                      }`}
                    >
                      {added ? `✓ ${tag}` : `+ ${tag}`}
                    </button>
                  )
                })}
              </div>

              <textarea
                rows={4}
                value={preferences}
                onChange={e => setPreferences(e.target.value)}
                placeholder={`例如：${destination} 经典景点与地道美食结合，减少折返，适合朋友同行`}
                className="w-full resize-none appearance-none border border-border rounded-2xl border-solid bg-canvas/55 p-3.5 text-sm text-ink leading-relaxed outline-none transition focus:border-ink/35 focus:bg-surface placeholder:text-subtle"
              />
            </div>

            {/* Smooth iOS-Style Toggle Switch Row */}
            <button
              type="button"
              role="switch"
              aria-checked={replaceExisting}
              onClick={() => setReplaceExisting(v => !v)}
              className="w-full flex cursor-pointer items-center justify-between gap-3 border-0 rounded-2xl bg-canvas/75 px-4 py-3 text-left transition-colors hover:bg-soft/80"
            >
              <div>
                <div className="text-xs text-ink font-semibold">生成后覆盖当前已有日程</div>
                <div className="mt-0.5 text-[11px] text-subtle">关闭时将追加到现有日程之后</div>
              </div>
              <span
                className={`relative h-6 w-11 inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors duration-250 ${
                  replaceExisting ? 'bg-obsidian' : 'bg-[#D6DAE2]'
                }`}
              >
                <span
                  className={`h-5 w-5 flex items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    replaceExisting ? 'translate-x-5' : 'translate-x-0'
                  }`}
                >
                  {replaceExisting && <Check className="tm-pop h-2.5 w-2.5 stroke-[3] text-obsidian" />}
                </span>
              </span>
            </button>

            <button
              type="submit"
              disabled={loading || !aiEnabled}
              className="h-11.5 w-full d-btn-black text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4" />
              <span>{loading ? '正在规划每日路线...' : '生成每日行程方案'}</span>
            </button>
          </form>
        )}

        {mode === 'parse' && (
          <form key="ai-parse" onSubmit={handleParse} className="tm-tab-enter flex flex-col gap-5">
            <div>
              <div className="mb-2 text-xs text-muted font-semibold">订单 / 确认短信文本</div>
              <textarea
                rows={7}
                value={bookingText}
                onChange={e => setBookingText(e.target.value)}
                placeholder="粘贴机票、高铁、酒店或门票确认短信/邮件内容，系统将自动提取时间与预订号并写入日程"
                className="w-full resize-none appearance-none border border-border rounded-2xl border-solid bg-canvas/55 p-3.5 text-sm text-ink leading-relaxed outline-none transition focus:border-ink/35 focus:bg-surface placeholder:text-subtle"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !aiEnabled || !bookingText.trim()}
              className="h-11.5 w-full d-btn-black text-sm font-semibold"
            >
              <FileText className="h-4 w-4" />
              <span>{loading ? '正在智能解析...' : '识别并导入日程'}</span>
            </button>
          </form>
        )}

        {mode === 'chat' && (
          <div key="ai-chat" className="tm-tab-enter min-h-0 flex flex-1 flex-col gap-3">
            <div className="min-h-280px flex flex-1 flex-col gap-3 overflow-y-auto rounded-[22px] bg-canvas/75 p-4">
              {messages.length === 0
                ? (
                    <div className="my-auto flex flex-col items-center text-center">
                      <div className="h-11 w-11 flex items-center justify-center rounded-full bg-skyaccent-soft text-skyaccent">
                        <Sparkles className="h-5 w-5" />
                      </div>
                      <div className="mt-3 text-base text-ink font-semibold font-serif">
                        关于
                        {' '}
                        {destination}
                        ，想了解什么？
                      </div>
                      <p className="mb-0 mt-1 max-w-240px text-xs text-muted leading-relaxed">
                        随时询问当地交通、路线顺路度、美食推荐或行前贴士。
                      </p>

                      <div className="mt-4 w-full flex flex-col gap-1.5">
                        {QUICK_QUESTIONS.map(q => (
                          <button
                            key={q}
                            type="button"
                            disabled={!aiEnabled}
                            onClick={() => handleSendChat(q)}
                            className="shadow-xs w-full cursor-pointer border border-black/[0.04] rounded-full border-solid bg-surface px-3.5 py-2 text-left text-xs text-ink font-medium transition disabled:cursor-not-allowed hover:bg-soft/70 disabled:opacity-50"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                : messages.map(m => (
                    <div
                      key={m.id}
                      className={`max-w-86% whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === 'user'
                          ? 'self-end bg-obsidian text-white shadow-sm'
                          : 'self-start bg-surface text-ink shadow-[0_4px_14px_-6px_rgba(20,21,24,0.08)]'
                      }`}
                    >
                      {m.content}
                    </div>
                  ))}
            </div>

            <div className="tm-ai-shell">
              <div className="tm-ai-inner gap-2 p-1.5 pl-4">
                <input
                  type="text"
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleSendChat()
                    }
                  }}
                  placeholder="输入你的旅行问题..."
                  disabled={!aiEnabled}
                  className="min-w-0 flex-1 border-0 bg-transparent text-sm text-ink outline-none placeholder:text-subtle"
                />
                <button
                  type="button"
                  disabled={loading || !aiEnabled || !chatInput.trim()}
                  onClick={() => handleSendChat()}
                  aria-label="发送消息"
                  className="h-8.5 w-8.5 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-obsidian text-white transition hover:bg-obsidian-hover disabled:opacity-35"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 border border-[#FECACA] rounded-2xl border-solid bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="flex items-start gap-2 border border-[#BBF7D0] rounded-2xl border-solid bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#15803D]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>
    </Drawer>
  )
}
