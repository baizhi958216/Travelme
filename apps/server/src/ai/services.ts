import type { TripDTO } from '@travelme/shared'
import { AiGeneratedItemSchema, getTripDayCount } from '@travelme/shared'
import { z } from 'zod'
import { callChatCompletion, extractJson } from './client.js'
import { buildBookingParsePrompt, buildConciergePrompt, buildItineraryPrompt } from './prompts.js'

const ItemsEnvelopeSchema = z.object({
  items: z.array(AiGeneratedItemSchema).min(1).max(40),
})

export async function generateTripItinerary(params: {
  trip: TripDTO
  pace: 'relaxed' | 'balanced' | 'packed'
  preferences: string
}) {
  const dayCount = getTripDayCount(params.trip.startDate, params.trip.endDate)
  const systemPrompt = buildItineraryPrompt({
    trip: params.trip,
    dayCount,
    pace: params.pace,
    preferences: params.preferences,
  })

  const raw = await callChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `请为「${params.trip.destination}」规划 ${dayCount} 天行程。` },
    ],
    jsonMode: true,
    temperature: 0.6,
    timeoutMs: 60000,
  })

  const parsed = ItemsEnvelopeSchema.parse(extractJson(raw))
  return parsed.items.map(item => ({
    ...item,
    dayIndex: Math.min(Math.max(0, item.dayIndex), dayCount - 1),
    currency: item.currency || params.trip.baseCurrency,
  }))
}

export async function parseBookingText(trip: TripDTO, text: string) {
  const dayCount = getTripDayCount(trip.startDate, trip.endDate)
  const systemPrompt = buildBookingParsePrompt(trip, dayCount)

  const raw = await callChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: text },
    ],
    jsonMode: true,
    temperature: 0.2,
    timeoutMs: 35000,
  })

  const parsed = ItemsEnvelopeSchema.parse(extractJson(raw))
  return parsed.items.map(item => ({
    ...item,
    dayIndex: Math.min(Math.max(0, item.dayIndex), dayCount - 1),
    currency: item.currency || trip.baseCurrency,
  }))
}

export async function chatWithConcierge(params: {
  trip: TripDTO
  itemSummary: string
  totalSpent: number
  history: Array<{ role: 'user' | 'assistant', content: string }>
  message: string
}): Promise<string> {
  const systemPrompt = buildConciergePrompt({
    trip: params.trip,
    itemSummary: params.itemSummary,
    totalSpent: params.totalSpent,
  })

  return callChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      ...params.history,
      { role: 'user', content: params.message },
    ],
    temperature: 0.5,
    timeoutMs: 45000,
  })
}
