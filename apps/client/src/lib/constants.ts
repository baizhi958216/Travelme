import type { ActivityCategory, ChecklistCategory } from '@travelme/shared'
import type { LucideIcon } from 'lucide-react'
import {
  Backpack,
  BedDouble,
  Camera,
  Car,
  FileBadge,
  Package,
  Pill,
  Plane,
  Plug,
  Shirt,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Utensils,
} from 'lucide-react'

export const COVER_THEMES: Record<string, { bg: string, accent: string, accent2: string, label: string }> = {
  sakura: { bg: '#FDF1F3', accent: '#EE9CA7', accent2: '#F8D4DA', label: '樱粉淡雅' },
  sage: { bg: '#EEF7F3', accent: '#7FB69E', accent2: '#C8E6D8', label: '鼠尾草绿' },
  sky: { bg: '#EEF5FA', accent: '#7BAFD4', accent2: '#C7E0F2', label: '晴空雾蓝' },
  apricot: { bg: '#FEF4ED', accent: '#F2A679', accent2: '#FBD8C0', label: '暖杏日落' },
  lavender: { bg: '#F5F1FA', accent: '#B39CD0', accent2: '#DDD1EE', label: '丁香轻紫' },
}

export const ACTIVITY_META: Record<ActivityCategory, { label: string, icon: LucideIcon, bg: string, color: string }> = {
  flight: { label: '航班', icon: Plane, bg: '#EEF5FA', color: '#4B7FA6' },
  train: { label: '列车', icon: TrainFront, bg: '#EEF7F3', color: '#4F876F' },
  hotel: { label: '住宿', icon: BedDouble, bg: '#F5F1FA', color: '#7D63A3' },
  food: { label: '美食', icon: Utensils, bg: '#FEF4ED', color: '#C97748' },
  sightseeing: { label: '景点', icon: Camera, bg: '#FDF1F3', color: '#C76977' },
  shopping: { label: '购物', icon: ShoppingBag, bg: '#FDF6E7', color: '#A67C2E' },
  transport: { label: '交通', icon: Car, bg: '#F2F4F7', color: '#5A6472' },
  other: { label: '其他', icon: Sparkles, bg: '#F4EFE7', color: '#6E675F' },
}

export const CHECKLIST_META: Record<ChecklistCategory, { label: string, icon: LucideIcon }> = {
  documents: { label: '证件签证', icon: FileBadge },
  electronics: { label: '电子设备', icon: Plug },
  clothing: { label: '衣物穿搭', icon: Shirt },
  medicine: { label: '药品护理', icon: Pill },
  essentials: { label: '随身日用', icon: Backpack },
  other: { label: '其他准备', icon: Package },
}
