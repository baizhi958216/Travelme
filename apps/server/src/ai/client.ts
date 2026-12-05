import type { AiStatusDTO } from '@travelme/shared'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface AiConfig {
  baseUrl: string
  apiKey: string
  model: string
}

export function getAiConfig(): AiConfig {
  return {
    baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    apiKey: (process.env.AI_API_KEY || '').trim(),
    model: (process.env.AI_MODEL || 'gpt-4o-mini').trim(),
  }
}

export function getAiStatus(): AiStatusDTO {
  const cfg = getAiConfig()
  return {
    enabled: Boolean(cfg.apiKey),
    model: cfg.model,
  }
}

// Simple per-user sliding-window rate limiter (20 requests / 10 minutes)
const userHits = new Map<string, number[]>()
const WINDOW_MS = 10 * 60 * 1000
const MAX_REQUESTS = 20

export function checkAiRateLimit(userId: string): boolean {
  const now = Date.now()
  const recent = (userHits.get(userId) || []).filter(ts => now - ts < WINDOW_MS)
  if (recent.length >= MAX_REQUESTS) {
    userHits.set(userId, recent)
    return false
  }
  recent.push(now)
  userHits.set(userId, recent)
  return true
}

export async function callChatCompletion(options: {
  messages: ChatMessage[]
  jsonMode?: boolean
  temperature?: number
  timeoutMs?: number
}): Promise<string> {
  const cfg = getAiConfig()
  if (!cfg.apiKey)
    throw new Error('尚未在服务端配置 AI_API_KEY')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 45000)

  try {
    const body: Record<string, unknown> = {
      model: cfg.model,
      messages: options.messages,
      temperature: options.temperature ?? 0.5,
    }
    if (options.jsonMode)
      body.response_format = { type: 'json_object' }

    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    const data = await res.json().catch(() => ({})) as {
      choices?: Array<{ message?: { content?: string } }>
      error?: { message?: string }
    }

    if (!res.ok)
      throw new Error(data.error?.message || `AI 接口请求失败 (${res.status})`)

    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content)
      throw new Error('AI 未返回有效内容')
    return content
  }
  catch (err) {
    if (err instanceof Error && err.name === 'AbortError')
      throw new Error('AI 响应超时，请稍后重试')
    throw err
  }
  finally {
    clearTimeout(timer)
  }
}

export function extractJson(raw: string): unknown {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  return JSON.parse(cleaned)
}
