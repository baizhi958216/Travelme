import { z } from 'zod'

export const TripScopeSchema = z.enum(['domestic', 'international'])
export type TripScope = z.infer<typeof TripScopeSchema>

export const MemberRoleSchema = z.enum(['owner', 'editor', 'viewer'])
export type MemberRole = z.infer<typeof MemberRoleSchema>

export const ActivityCategorySchema = z.enum([
  'flight',
  'train',
  'hotel',
  'food',
  'sightseeing',
  'shopping',
  'transport',
  'other',
])
export type ActivityCategory = z.infer<typeof ActivityCategorySchema>

export const ActivityStatusSchema = z.enum([
  'none',
  'to_book',
  'to_confirm',
  'confirmed',
  'done',
])
export type ActivityStatus = z.infer<typeof ActivityStatusSchema>

export const TransitModeSchema = z.enum([
  'none',
  'walk',
  'subway',
  'bus',
  'taxi',
  'train',
  'drive',
  'ferry',
])
export type TransitMode = z.infer<typeof TransitModeSchema>

export const ChecklistCategorySchema = z.enum([
  'documents',
  'electronics',
  'clothing',
  'medicine',
  'essentials',
  'other',
])
export type ChecklistCategory = z.infer<typeof ChecklistCategorySchema>

export const RegisterSchema = z.object({
  email: z.string().email('请输入有效邮箱'),
  password: z.string().min(6, '密码至少 6 位'),
  name: z.string().min(1, '请输入昵称').max(32),
})

export const LoginSchema = z.object({
  email: z.string().email('请输入有效邮箱'),
  password: z.string().min(1, '请输入密码'),
})

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1, '请输入昵称').max(32, '昵称最多 32 个字符').optional(),
  avatarColor: z.string().regex(/^#[0-9A-F]{6}$/i, '头像颜色格式不正确').optional(),
  avatarUrl: z.string().max(1000).optional(),
})

export const UploadMediaSchema = z.object({
  dataUrl: z.string().min(32, '图片数据无效').max(4_000_000, '图片体积过大'),
})

export const CreateTripSchema = z.object({
  title: z.string().min(1, '请输入行程名称').max(80),
  destination: z.string().min(1, '请输入目的地').max(80),
  countryCode: z.string().min(2).max(4).default('CN'),
  scope: TripScopeSchema.default('domestic'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式需为 YYYY-MM-DD'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式需为 YYYY-MM-DD'),
  baseCurrency: z.string().min(3).max(3).default('CNY'),
  timezone: z.string().min(2).default('Asia/Shanghai'),
  coverTheme: z.string().default('sakura'),
  coverUrl: z.string().max(1000).optional().default(''),
  notes: z.string().max(1000).optional().default(''),
  memo: z.string().max(4000).optional().default(''),
})

export const UpdateTripSchema = CreateTripSchema.partial()

export const CreateItemSchema = z.object({
  dayIndex: z.number().int().min(0),
  sortOrder: z.number().int().min(0).default(0),
  title: z.string().min(1, '请输入活动名称').max(120),
  category: ActivityCategorySchema.default('sightseeing'),
  status: ActivityStatusSchema.optional().default('none'),
  startTime: z.string().max(10).optional().default(''),
  endTime: z.string().max(10).optional().default(''),
  timezone: z.string().optional().default(''),
  locationName: z.string().max(120).optional().default(''),
  address: z.string().max(240).optional().default(''),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  bookingRef: z.string().max(80).optional().default(''),
  costEstimate: z.number().min(0).optional().default(0),
  currency: z.string().min(3).max(3).optional().default('CNY'),
  notes: z.string().max(2000).optional().default(''),
  transitMode: TransitModeSchema.optional().default('none'),
  transitDetail: z.string().max(200).optional().default(''),
  transitDuration: z.string().max(40).optional().default(''),
})

export const UpdateItemSchema = CreateItemSchema.partial()

export const ReorderItemsSchema = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    dayIndex: z.number().int().min(0),
    sortOrder: z.number().int().min(0),
  })),
})

export const CreateExpenseSchema = z.object({
  title: z.string().min(1, '请输入消费项目').max(120),
  amount: z.number().positive('金额必须大于 0'),
  currency: z.string().min(3).max(3).default('CNY'),
  exchangeRate: z.number().positive().optional(),
  category: ActivityCategorySchema.default('food'),
  paidByUserId: z.string().uuid(),
  splitUserIds: z.array(z.string().uuid()).min(1, '至少选择一位分摊成员'),
  spentAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(500).optional().default(''),
})

export const CreateChecklistSchema = z.object({
  title: z.string().min(1, '请输入清单项').max(120),
  category: ChecklistCategorySchema.default('essentials'),
  assigneeUserId: z.string().uuid().nullable().optional(),
  isDone: z.boolean().optional().default(false),
})

export const UpdateChecklistSchema = CreateChecklistSchema.partial()

export const JoinTripSchema = z.object({
  inviteCode: z.string().min(4).max(32),
})

export interface UserPublic {
  id: string
  email: string
  name: string
  avatarColor: string
  avatarUrl?: string
}

export interface TripMemberDTO {
  userId: string
  role: MemberRole
  joinedAt: string
  user: UserPublic
}

export interface TripMemberPreviewDTO {
  id: string
  name: string
  avatarColor: string
  avatarUrl?: string
}

export interface TripDTO {
  id: string
  title: string
  destination: string
  countryCode: string
  scope: TripScope
  startDate: string
  endDate: string
  baseCurrency: string
  timezone: string
  coverTheme: string
  coverUrl: string
  inviteCode: string
  notes: string
  memo: string
  createdBy: string
  createdAt: string
  updatedAt: string
  role?: MemberRole
  memberCount?: number
  memberPreviews?: TripMemberPreviewDTO[]
}

export interface ItineraryItemDTO {
  id: string
  tripId: string
  dayIndex: number
  sortOrder: number
  title: string
  category: ActivityCategory
  status: ActivityStatus
  startTime: string
  endTime: string
  timezone: string
  locationName: string
  address: string
  lat: number | null
  lng: number | null
  bookingRef: string
  costEstimate: number
  currency: string
  notes: string
  transitMode: TransitMode
  transitDetail: string
  transitDuration: string
  updatedBy: string | null
  updatedAt: string
}

export interface PlaceSearchResultDTO {
  name: string
  displayName: string
  address: string
  lat: number
  lng: number
}

export interface RouteSegmentDTO {
  coordinates: Array<[number, number]>
  distanceMeters: number
  durationSeconds: number
  source: 'osrm' | 'straight'
}

export interface ExchangeRatesDTO {
  base: 'CNY'
  ratesToCNY: Record<string, number>
  source: 'live' | 'fallback'
  updatedAt: string
}

export interface DestinationMetaDTO {
  scope: TripScope
  countryCode: string
  baseCurrency: string
  timezone: string
  lat?: number
  lng?: number
}

export interface DestinationPhotoDTO {
  url: string
  source: 'unsplash' | 'wikimedia' | 'fallback'
  attribution?: string
}

export interface ExpenseDTO {
  id: string
  tripId: string
  title: string
  amount: number
  currency: string
  exchangeRate: number
  baseAmount: number
  category: ActivityCategory
  paidByUserId: string
  splitUserIds: string[]
  spentAt: string
  notes: string
  createdAt: string
}

export interface ChecklistItemDTO {
  id: string
  tripId: string
  title: string
  category: ChecklistCategory
  assigneeUserId: string | null
  isDone: boolean
  updatedAt: string
}

export interface TripInviteHighlightDTO {
  dayIndex: number
  title: string
  category: ActivityCategory
}

export interface TripInvitePreviewDTO {
  tripId: string
  title: string
  destination: string
  countryCode: string
  scope: TripScope
  startDate: string
  endDate: string
  coverTheme: string
  coverUrl: string
  inviteCode: string
  notes: string
  totalDays: number
  itemCount: number
  memberCount: number
  highlights: TripInviteHighlightDTO[]
  host: TripMemberPreviewDTO | null
  memberPreviews: TripMemberPreviewDTO[]
  isMember?: boolean
}

export interface TripDetailDTO extends TripDTO {
  members: TripMemberDTO[]
  items: ItineraryItemDTO[]
  expenses: ExpenseDTO[]
  checklists: ChecklistItemDTO[]
}

export interface PresenceUser {
  userId: string
  name: string
  avatarColor: string
  avatarUrl?: string
  activeTab: string
}

export type WsServerEvent
  = | { type: 'presence', users: PresenceUser[] }
    | { type: 'trip_updated', trip: TripDTO, actorName: string }
    | { type: 'item_created', item: ItineraryItemDTO, actorName: string }
    | { type: 'item_updated', item: ItineraryItemDTO, actorName: string }
    | { type: 'item_deleted', itemId: string, actorName: string }
    | { type: 'items_reordered', items: Array<{ id: string, dayIndex: number, sortOrder: number }>, actorName: string }
    | { type: 'expense_created', expense: ExpenseDTO, actorName: string }
    | { type: 'expense_deleted', expenseId: string, actorName: string }
    | { type: 'checklist_created', item: ChecklistItemDTO, actorName: string }
    | { type: 'checklist_updated', item: ChecklistItemDTO, actorName: string }
    | { type: 'checklist_deleted', itemId: string, actorName: string }
    | { type: 'member_joined', member: TripMemberDTO }
    | { type: 'pong' }
