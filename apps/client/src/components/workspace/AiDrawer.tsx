import type { ItineraryItemDTO } from '@travelme/shared'
import { FileText, Loader2, MessageSquare, Send, Sparkles, Wand2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../../lib/api'

interface AiDrawerProps {
  tripId: string
  destination: string
  onClose: () => void
  onItemsAdded: (items: ItineraryItemDTO[], replaced: boolean) => void
}

type AiMode = 'generate' | 'parse' | 'chat'

export function AiDrawer({ tripId, destination, onClose, onItemsAdded }: AiDrawerProps) {
  const [mode, setMode] = useState<AiMode>('generate')
  const [aiEnabled, setAiEnabled] = useState(true)
  const [modelName, setModelName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Generate state
  const [pace, setPace] = useState<'relaxed' | 'balanced' | 'packed'>('balanced')
  const [preferences, setPreferences] = useState('')
  const [replaceExisting, setReplaceExisting] = useState(false)

  // Parse state
  const [bookingText, setBookingText] = useState('')

  // Chat state
  const [chatInput, setChatInput] = useState('')
  const [messages, setMessages] = useState<Array<{ id: string, role: 'user' | 'assistant', content: string }>>([])

  useEffect(() => {
    api.aiStatus()
      .then((res) => {
        setAiEnabled(res.enabled)
        setModelName(res.model)
      })
      .catch(() => {})
  }, [])

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    setLoading(true)
    try {
      const res = await api.aiGenerateItinerary(tripId, { preferences, pace, replaceExisting })
      onItemsAdded(res.items, replaceExisting)
      setSuccessMsg(`已生成 ${res.items.length} 项安排并同步`)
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
      setSuccessMsg(`已解析并添加 ${res.items.length} 项到日程`)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '解析失败')
    }
    finally {
      setLoading(false)
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault()
    const text = chatInput.trim()
    if (!text || loading)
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
    <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-0 sm:items-center sm:p-4">
      <div className="safe-bottom max-h-88dvh w-full flex flex-col overflow-x-hidden border border-border rounded-t-3xl bg-surface p-5 shadow-xl sm:max-w-500px sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 flex items-center justify-center rounded-xl bg-lavender-soft text-lavender-dark">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="m-0 text-base text-ink font-extrabold">AI 助手</h3>
              {modelName && <div className="text-[10px] text-muted">{modelName}</div>}
            </div>
          </div>
          <button type="button" onClick={onClose} className="h-8 w-8 flex cursor-pointer items-center justify-center border-0 rounded-full bg-cream text-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {!aiEnabled && (
          <div className="mb-3 rounded-2xl bg-apricot-soft px-3.5 py-2.5 text-xs text-apricot-dark font-medium">
            服务端尚未配置 AI_API_KEY
          </div>
        )}

        <div className="grid grid-cols-3 mb-4 border border-border rounded-full bg-cream p-1">
          {([
            ['generate', '生成行程', Wand2],
            ['parse', '解析票据', FileText],
            ['chat', '问答', MessageSquare],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key)
                setError('')
                setSuccessMsg('')
              }}
              className={`inline-flex cursor-pointer items-center justify-center gap-1 border-0 rounded-full py-2 text-xs font-semibold transition ${
                mode === key ? 'bg-white text-ink shadow-sm' : 'bg-transparent text-muted'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {mode === 'generate' && (
            <form onSubmit={handleGenerate} className="flex flex-col gap-3">
              <div>
                <label className="mb-1.5 block text-xs text-muted font-semibold">行程节奏</label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    ['relaxed', '轻松慢游'],
                    ['balanced', '张弛有度'],
                    ['packed', '充实打卡'],
                  ] as const).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPace(val)}
                      className={`cursor-pointer border-[1.5px] rounded-xl py-2 text-xs font-bold transition ${
                        pace === val ? 'bg-sage-soft border-sage text-sage-dark' : 'bg-cream/50 border-border text-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-muted font-semibold">偏好</label>
                <textarea
                  rows={3}
                  value={preferences}
                  onChange={e => setPreferences(e.target.value)}
                  placeholder={`例如：${destination} 小众咖啡馆、美食优先、少走路`}
                  className="input-soft resize-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={e => setReplaceExisting(e.target.checked)}
                  className="h-4 w-4 accent-sage"
                />
                覆盖当前已有日程
              </label>

              <button type="submit" disabled={loading || !aiEnabled} className="mt-1 w-full btn-primary py-3 disabled:opacity-50">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                {loading ? '生成中...' : '生成行程'}
              </button>
            </form>
          )}

          {mode === 'parse' && (
            <form onSubmit={handleParse} className="flex flex-col gap-3">
              <textarea
                rows={5}
                required
                value={bookingText}
                onChange={e => setBookingText(e.target.value)}
                placeholder="粘贴机票、高铁、酒店或门票确认短信/邮件内容"
                className="input-soft resize-none"
              />
              <button type="submit" disabled={loading || !aiEnabled} className="w-full btn-primary py-3 disabled:opacity-50">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                {loading ? '解析中...' : '解析并入库'}
              </button>
            </form>
          )}

          {mode === 'chat' && (
            <div className="flex flex-col gap-3">
              <div className="max-h-260px min-h-140px flex flex-col gap-2 overflow-y-auto rounded-2xl bg-cream/50 p-3">
                {messages.length === 0
                  ? (
                      <div className="my-auto text-center text-xs text-muted">
                        询问关于
                        {' '}
                        {destination}
                        {' '}
                        的交通、美食、签证或路线建议
                      </div>
                    )
                  : messages.map(m => (
                      <div
                        key={m.id}
                        className={`max-w-85% whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          m.role === 'user'
                            ? 'self-end bg-sage text-white'
                            : 'self-start bg-surface border border-border text-ink'
                        }`}
                      >
                        {m.content}
                      </div>
                    ))}
              </div>
              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  placeholder="输入问题..."
                  className="input-soft flex-1"
                />
                <button type="submit" disabled={loading || !aiEnabled} className="btn-primary shrink-0 !px-3.5 disabled:opacity-50">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-2xl bg-sakura-soft px-3.5 py-2.5 text-xs text-sakura-dark font-medium">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="mt-3 rounded-2xl bg-sage-soft px-3.5 py-2.5 text-xs text-sage-dark font-medium">
              {successMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
