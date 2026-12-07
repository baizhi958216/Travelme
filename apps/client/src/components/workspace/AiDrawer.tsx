import type { ItineraryItemDTO } from '@travelme/shared'
import { Alert, Checkbox, Drawer, Form, Input } from 'antd'
import { ArrowUp, Bot, FileText, MessageSquare, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { FAN_PREVIEW_PHOTOS } from '../../lib/constants'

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

  async function handleGenerate() {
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

  async function handleParse() {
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

  async function handleSendChat() {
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
    <Drawer
      open
      title={(
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 flex items-center justify-center rounded-full bg-obsidian text-white">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <div className="text-base text-ink font-bold leading-tight">AI 行程助手</div>
            <div className="text-[11px] text-muted font-normal">{destination}</div>
          </div>
        </div>
      )}
      placement="right"
      size="default"
      onClose={onClose}
      destroyOnHidden
    >
      <div className="h-full flex flex-col gap-4">
        {!aiEnabled && (
          <Alert
            type="warning"
            showIcon
            className="!rounded-2xl"
            message="智能行程助手暂未开启"
            description="请联系管理员在服务端完成配置后使用。"
          />
        )}

        {/* Pill Mode Switch */}
        <div className="grid grid-cols-3 rounded-full bg-surface p-1 shadow-[0_2px_10px_rgba(17,17,17,0.04)]">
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
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 border-0 rounded-full py-2 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-transparent text-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            )
          })}
        </div>

        {mode === 'generate' && (
          <Form layout="vertical" onFinish={handleGenerate}>
            <Form.Item label="行程节奏">
              <div className="grid grid-cols-3 gap-2">
                {PACE_OPTIONS.map((opt) => {
                  const active = pace === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPace(opt.value)}
                      className={`cursor-pointer border-0 rounded-2xl px-2 py-2.5 text-center transition-all ${
                        active
                          ? 'bg-[#111111] text-white shadow-[0_6px_16px_rgba(17,17,17,0.18)]'
                          : 'bg-surface text-ink shadow-[0_2px_8px_rgba(17,17,17,0.04)] hover:bg-soft'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className={`mt-0.5 text-[10px] ${active ? 'text-white/70' : 'text-muted'}`}>
                        {opt.desc}
                      </div>
                    </button>
                  )
                })}
              </div>
            </Form.Item>

            <Form.Item label="出行偏好">
              <Input.TextArea
                rows={4}
                value={preferences}
                onChange={e => setPreferences(e.target.value)}
                placeholder={`例如：${destination} 经典景点与地道美食结合，减少折返，适合朋友同行`}
              />
            </Form.Item>

            <Form.Item>
              <Checkbox checked={replaceExisting} onChange={e => setReplaceExisting(e.target.checked)}>
                <span className="text-xs text-muted">生成后覆盖当前已有日程</span>
              </Checkbox>
            </Form.Item>

            <button
              type="submit"
              disabled={loading || !aiEnabled}
              className="h-11.5 w-full d-btn-black"
            >
              <span>{loading ? '正在规划中...' : '生成每日行程方案'}</span>
            </button>
          </Form>
        )}

        {mode === 'parse' && (
          <Form layout="vertical" onFinish={handleParse}>
            <Form.Item label="订单 / 确认短信文本">
              <Input.TextArea
                rows={6}
                value={bookingText}
                onChange={e => setBookingText(e.target.value)}
                placeholder="粘贴机票、高铁、酒店或门票确认短信/邮件内容，系统将自动提取时间与预订号并写入日程"
              />
            </Form.Item>
            <button
              type="submit"
              disabled={loading || !aiEnabled || !bookingText.trim()}
              className="h-11.5 w-full d-btn-black"
            >
              <span>{loading ? '正在解析...' : '识别并导入日程'}</span>
            </button>
          </Form>
        )}

        {/* Chat Mode modeled after Shot 1 AI Assistant! */}
        {mode === 'chat' && (
          <div className="min-h-0 flex flex-1 flex-col gap-3">
            <div className="min-h-280px flex flex-1 flex-col gap-3 overflow-y-auto rounded-2xl bg-canvas p-4">
              {messages.length === 0
                ? (
                    <div className="my-auto flex flex-col items-center text-center">
                      {/* Fanned 3-Photo Stack (Exact Shot 1 & Shot 3!) */}
                      <div className="mb-5 flex items-center justify-center">
                        <div className="h-18 w-15 overflow-hidden rounded-xl shadow-md ring-2 ring-white -rotate-8">
                          <img src={FAN_PREVIEW_PHOTOS[0]} alt="" className="h-full w-full object-cover" />
                        </div>
                        <div className="z-10 h-22 w-18 overflow-hidden rounded-xl shadow-lg ring-2 ring-white -mx-3 -translate-y-1.5">
                          <img src={FAN_PREVIEW_PHOTOS[1]} alt="" className="h-full w-full object-cover" />
                        </div>
                        <div className="h-18 w-15 rotate-8 overflow-hidden rounded-xl shadow-md ring-2 ring-white">
                          <img src={FAN_PREVIEW_PHOTOS[2]} alt="" className="h-full w-full object-cover" />
                        </div>
                      </div>
                      <div className="text-sm text-ink font-bold">
                        关于
                        {' '}
                        {destination}
                        ，想了解什么？
                      </div>
                      <p className="mb-0 mt-1 max-w-240px text-xs text-muted leading-relaxed">
                        可以咨询当地交通、路线规划、美食推荐或签证贴士。
                      </p>
                    </div>
                  )
                : messages.map(m => (
                    <div
                      key={m.id}
                      className={`max-w-86% whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === 'user'
                          ? 'self-end rounded-br-sm bg-obsidian text-white'
                          : 'self-start rounded-bl-sm bg-surface text-ink shadow-[0_2px_10px_rgba(17,17,17,0.04)]'
                      }`}
                    >
                      {m.content}
                    </div>
                  ))}
            </div>

            {/* Shot 1 & Shot 3 Pill Prompt Bar with Circular Black ↑ Button */}
            <div className="flex items-center gap-2 rounded-full bg-surface py-1.5 pl-4 pr-1.5 shadow-[0_4px_20px_rgba(17,17,17,0.06)]">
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
                onClick={handleSendChat}
                aria-label="发送消息"
                className="h-9 w-9 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-obsidian text-white transition hover:bg-obsidian-hover disabled:opacity-35"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {error && <Alert type="error" showIcon message={error} className="!rounded-2xl" />}
        {successMsg && <Alert type="success" showIcon message={successMsg} className="!rounded-2xl" />}
      </div>
    </Drawer>
  )
}
