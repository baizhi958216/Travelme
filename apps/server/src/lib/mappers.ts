import type {
  ChecklistItemDTO,
  ExpenseDTO,
  ItineraryItemDTO,
  MemberRole,
  TripDTO,
  TripMemberPreviewDTO,
} from '@travelme/shared'
import type { checklists, expenses, itineraryItems, trips } from '../db/schema.js'

export function toTripDTO(
  row: typeof trips.$inferSelect,
  extra?: { role?: MemberRole, memberCount?: number, memberPreviews?: TripMemberPreviewDTO[] },
): TripDTO {
  return {
    id: row.id,
    title: row.title,
    destination: row.destination,
    countryCode: row.countryCode,
    scope: row.scope as TripDTO['scope'],
    startDate: row.startDate,
    endDate: row.endDate,
    baseCurrency: row.baseCurrency,
    timezone: row.timezone,
    coverTheme: row.coverTheme,
    coverUrl: row.coverUrl || '',
    inviteCode: row.inviteCode,
    notes: row.notes,
    memo: row.memo,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    role: extra?.role,
    memberCount: extra?.memberCount,
    memberPreviews: extra?.memberPreviews,
  }
}

export function toItemDTO(row: typeof itineraryItems.$inferSelect): ItineraryItemDTO {
  return {
    id: row.id,
    tripId: row.tripId,
    dayIndex: row.dayIndex,
    sortOrder: row.sortOrder,
    title: row.title,
    category: row.category as ItineraryItemDTO['category'],
    status: (row.status || 'none') as ItineraryItemDTO['status'],
    startTime: row.startTime,
    endTime: row.endTime,
    timezone: row.timezone,
    locationName: row.locationName,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    bookingRef: row.bookingRef,
    costEstimate: row.costEstimate,
    currency: row.currency,
    notes: row.notes,
    transitMode: (row.transitMode || 'none') as ItineraryItemDTO['transitMode'],
    transitDetail: row.transitDetail || '',
    transitDuration: row.transitDuration || '',
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function toExpenseDTO(row: typeof expenses.$inferSelect): ExpenseDTO {
  return {
    id: row.id,
    tripId: row.tripId,
    title: row.title,
    amount: row.amount,
    currency: row.currency,
    exchangeRate: row.exchangeRate,
    baseAmount: row.baseAmount,
    category: row.category as ExpenseDTO['category'],
    paidByUserId: row.paidByUserId,
    splitUserIds: row.splitUserIds,
    spentAt: row.spentAt,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  }
}

export function toChecklistDTO(row: typeof checklists.$inferSelect): ChecklistItemDTO {
  return {
    id: row.id,
    tripId: row.tripId,
    title: row.title,
    category: row.category as ChecklistItemDTO['category'],
    assigneeUserId: row.assigneeUserId,
    isDone: row.isDone,
    updatedAt: row.updatedAt.toISOString(),
  }
}
