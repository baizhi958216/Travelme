import type { ActivityCategory, ActivityStatus, ChecklistCategory, TransitMode } from '@travelme/shared'
import type { LucideIcon } from 'lucide-react'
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

export {
  ACTIVITY_STATUS_OPTIONS,
  AUTH_HERO_PHOTO,
  COVER_THEMES,
  DAY_COLORS,
  FAN_PREVIEW_PHOTOS,
  formatDistance,
  formatMoney,
  getDayColor,
  getTripCountdownText,
} from '@travelme/client-core'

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

export const CHECKLIST_META: Record<ChecklistCategory, { label: string, icon: LucideIcon }> = {
  documents: { label: '证件签证', icon: FileBadge },
  electronics: { label: '电子设备', icon: Plug },
  clothing: { label: '衣物穿搭', icon: Shirt },
  medicine: { label: '药品护理', icon: Pill },
  essentials: { label: '随身日用', icon: Backpack },
  other: { label: '其他物品', icon: Package },
}
