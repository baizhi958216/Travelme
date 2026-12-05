import { z } from 'zod'
import { ActivityCategorySchema } from './schemas.js'

export const AiGenerateItinerarySchema = z.object({
  preferences: z.string().max(500).optional().default(''),
  pace: z.enum(['relaxed', 'balanced', 'packed']).optional().default('balanced'),
  replaceExisting: z.boolean().optional().default(false),
})

export const AiParseBookingSchema = z.object({
  text: z.string().min(4, '请输入订单或确认函内容').max(4000),
})

export const AiChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(2000),
})

export const AiChatSchema = z.object({
  message: z.string().min(1, '请输入问题').max(1500),
  history: z.array(AiChatMessageSchema).max(12).optional().default([]),
})

export const AiGeneratedItemSchema = z.object({
  dayIndex: z.number().int().min(0),
  title: z.string().min(1).max(120),
  category: ActivityCategorySchema.catch('sightseeing'),
  startTime: z.string().max(10).optional().default(''),
  endTime: z.string().max(10).optional().default(''),
  locationName: z.string().max(120).optional().default(''),
  bookingRef: z.string().max(80).optional().default(''),
  costEstimate: z.number().min(0).optional().default(0),
  currency: z.string().min(3).max(3).optional().default('CNY'),
  notes: z.string().max(500).optional().default(''),
})

export interface AiStatusDTO {
  enabled: boolean
  model: string
}
