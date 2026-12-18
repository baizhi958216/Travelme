import type { ActivityStatus } from '@travelme/shared'
import { getCurrencyInfo } from '@travelme/shared'

export const COVER_THEMES: Record<string, { gradient: string, accent: string, label: string }> = {
  sky: {
    gradient: 'linear-gradient(145deg, #273B47 0%, #3E5866 100%)',
    accent: '#1D4E5F',
    label: '海雾蓝',
  },
  sage: {
    gradient: 'linear-gradient(145deg, #2A352E 0%, #445349 100%)',
    accent: '#2F5D46',
    label: '松林绿',
  },
  apricot: {
    gradient: 'linear-gradient(145deg, #52392D 0%, #735243 100%)',
    accent: '#9A4D2E',
    label: '陶土棕',
  },
  lavender: {
    gradient: 'linear-gradient(145deg, #2E3240 0%, #464B5E 100%)',
    accent: '#475569',
    label: '石板灰',
  },
  sakura: {
    gradient: 'linear-gradient(145deg, #4A3238 0%, #6B4952 100%)',
    accent: '#7F3D4B',
    label: '暮山绯',
  },
}

export const AUTH_HERO_PHOTO = 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1800&q=85'

export const FAN_PREVIEW_PHOTOS = [
  'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=80',
]

export const ACTIVITY_STATUS_OPTIONS: ActivityStatus[] = ['none', 'to_book', 'to_confirm', 'confirmed', 'done']

export const DAY_COLORS = [
  '#18181B',
  '#1D4E5F',
  '#2F5D46',
  '#9A4D2E',
  '#52525B',
  '#7F3D4B',
  '#3B5978',
  '#785E3B',
]

export function getDayColor(dayIndex: number): string {
  return DAY_COLORS[dayIndex % DAY_COLORS.length]
}

export function getTripCountdownText(startDate: string, endDate: string): { text: string, tone: 'upcoming' | 'ongoing' | 'done' } {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  const diffStart = Math.round((start.getTime() - today.getTime()) / 86400000)
  const diffEnd = Math.round((end.getTime() - today.getTime()) / 86400000)

  if (diffStart > 0)
    return { text: `${diffStart} 天后出发`, tone: 'upcoming' }
  if (diffEnd >= 0)
    return { text: '进行中', tone: 'ongoing' }
  return { text: '已结束', tone: 'done' }
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0)
    return ''
  if (meters < 1000)
    return `${Math.round(meters)}m`
  return `${(meters / 1000).toFixed(meters >= 10000 ? 0 : 1)}km`
}

const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'TWD'])

export function formatMoney(amount: number, currency: string): string {
  const info = getCurrencyInfo(currency)
  const digits = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2
  const formatted = new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount)
  return `${info.symbol}${formatted}`
}
