import type { ActivityCategory, ActivityStatus, ChecklistCategory, TransitMode } from '@travelme/shared'
import type { LucideIcon } from 'lucide-react'
import { getCurrencyInfo } from '@travelme/shared'
import {
  Backpack,
  BedDouble,
  Bus,
  Camera,
  Car,
  Compass,
  FileBadge,
  Footprints,
  Navigation,
  Package,
  Pill,
  Plane,
  Plug,
  Ship,
  Shirt,
  ShoppingBag,
  TrainFront,
  TramFront,
  Utensils,
} from 'lucide-react'

export const COVER_THEMES: Record<string, { gradient: string, accent: string, label: string }> = {
  sky: {
    gradient: 'linear-gradient(135deg, #2563EB 0%, #60A5FA 100%)',
    accent: '#3B82F6',
    label: '冰川蓝',
  },
  sage: {
    gradient: 'linear-gradient(135deg, #18181B 0%, #3F3F46 100%)',
    accent: '#18181B',
    label: '曜石黑',
  },
  apricot: {
    gradient: 'linear-gradient(135deg, #C2410C 0%, #FB923C 100%)',
    accent: '#EA580C',
    label: '落日橙',
  },
  lavender: {
    gradient: 'linear-gradient(135deg, #4338CA 0%, #818CF8 100%)',
    accent: '#6366F1',
    label: '暮夜蓝',
  },
  sakura: {
    gradient: 'linear-gradient(135deg, #BE123C 0%, #FB7185 100%)',
    accent: '#E11D48',
    label: '晚霞红',
  },
}

export const AUTH_HERO_PHOTO = 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1800&q=85'

export const FAN_PREVIEW_PHOTOS = [
  'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=80',
]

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

export const ACTIVITY_META: Record<ActivityCategory, { label: string, icon: LucideIcon }> = {
  flight: { label: '航班', icon: Plane },
  train: { label: '铁路', icon: TrainFront },
  hotel: { label: '住宿', icon: BedDouble },
  food: { label: '餐饮', icon: Utensils },
  sightseeing: { label: '景点', icon: Camera },
  shopping: { label: '购物', icon: ShoppingBag },
  transport: { label: '交通', icon: Car },
  other: { label: '其他', icon: Compass },
}

export const ACTIVITY_STATUS_META: Record<ActivityStatus, {
  label: string
  dotColor: string
  badgeClass: string
}> = {
  none: {
    label: '不标注',
    dotColor: '#A1A1AA',
    badgeClass: 'bg-canvas text-muted',
  },
  to_book: {
    label: '待预订',
    dotColor: '#EA580C',
    badgeClass: 'bg-[#FFF7ED] text-[#C2410C]',
  },
  to_confirm: {
    label: '待确认',
    dotColor: '#CA8A04',
    badgeClass: 'bg-[#FEFCE8] text-[#A16207]',
  },
  confirmed: {
    label: '已确认',
    dotColor: '#059669',
    badgeClass: 'bg-[#ECFDF5] text-[#047857]',
  },
  done: {
    label: '已完成',
    dotColor: '#52525B',
    badgeClass: 'bg-soft text-muted',
  },
}

export const ACTIVITY_STATUS_OPTIONS: ActivityStatus[] = ['none', 'to_book', 'to_confirm', 'confirmed', 'done']

export const TRANSIT_META: Record<TransitMode, {
  label: string
  shortLabel: string
  emoji: string
  color: string
  dashArray?: string
  icon: LucideIcon
}> = {
  none: { label: '未设置交通', shortLabel: '路线', emoji: '📍', color: '#64748B', dashArray: '4 6', icon: Navigation },
  walk: { label: '步行', shortLabel: '步行', emoji: '🚶', color: '#10B981', dashArray: '5 7', icon: Footprints },
  subway: { label: '地铁', shortLabel: '地铁', emoji: '🚇', color: '#6366F1', icon: TramFront },
  bus: { label: '公交', shortLabel: '公交', emoji: '🚌', color: '#F59E0B', icon: Bus },
  taxi: { label: '打车 / 网约车', shortLabel: '打车', emoji: '🚕', color: '#0EA5E9', icon: Car },
  drive: { label: '自驾', shortLabel: '自驾', emoji: '🚗', color: '#0284C7', icon: Car },
  train: { label: '高铁 / 火车', shortLabel: '铁路', emoji: '🚄', color: '#EC4899', dashArray: '10 6', icon: TrainFront },
  ferry: { label: '轮渡 / 船', shortLabel: '轮渡', emoji: '⛴️', color: '#06B6D4', dashArray: '6 6', icon: Ship },
}

export const DAY_COLORS = [
  '#111111',
  '#2563EB',
  '#059669',
  '#EA580C',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
  '#CA8A04',
]

export function getDayColor(dayIndex: number): string {
  return DAY_COLORS[dayIndex % DAY_COLORS.length]
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0)
    return ''
  if (meters < 1000)
    return `${Math.round(meters)}m`
  return `${(meters / 1000).toFixed(meters >= 10000 ? 0 : 1)}km`
}

export const CHECKLIST_META: Record<ChecklistCategory, { label: string, icon: LucideIcon }> = {
  documents: { label: '证件签证', icon: FileBadge },
  electronics: { label: '电子设备', icon: Plug },
  clothing: { label: '衣物穿搭', icon: Shirt },
  medicine: { label: '药品护理', icon: Pill },
  essentials: { label: '随身日用', icon: Backpack },
  other: { label: '其他物品', icon: Package },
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
