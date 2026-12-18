import type {
  AiStatusDTO,
  ChecklistItemDTO,
  DestinationMetaDTO,
  DestinationPhotoDTO,
  ExchangeRatesDTO,
  ExpenseDTO,
  ItineraryItemDTO,
  PlaceSearchResultDTO,
  RouteSegmentDTO,
  TransitMode,
  TripDetailDTO,
  TripDTO,
  TripInvitePreviewDTO,
  UserPublic,
} from '@travelme/shared'

let apiBase = ''
const TOKEN_KEY = 'travelme_token'
const CACHE_TRIPS_KEY = 'travelme_cache_trips'

export function setApiBaseUrl(url: string): void {
  apiBase = (url || '').replace(/\/$/, '')
}

export function getApiBaseUrl(): string {
  return apiBase
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token)
    localStorage.setItem(TOKEN_KEY, token)
  else
    localStorage.removeItem(TOKEN_KEY)
}

export function resolveMediaUrl(url?: string | null): string {
  const trimmed = (url || '').trim()
  if (!trimmed)
    return ''
  if (trimmed.startsWith('/api/') && apiBase)
    return `${apiBase}${trimmed}`
  return trimmed
}

export function isTauriRuntime(): boolean {
  return '__TAURI_INTERNALS__' in window
    || window.location.protocol === 'tauri:'
    || window.location.hostname === 'tauri.localhost'
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url)
    return
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      const platform = await invoke<string>('app_platform').catch(() => '')
      if (platform === 'ios') {
        await invoke('open_external_url', { url })
        return
      }
    }
    catch {
      // Fallback to browser open below
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function getOAuthStartUrl(
  provider: 'github' | 'google' | 'apple',
  customRedirect?: string,
): string {
  const isTauri = isTauriRuntime()
  const base = apiBase || (isTauri ? 'https://travelme.azhi.moe' : '')
  const redirect = customRedirect || `${window.location.origin}${window.location.pathname}`
  return `${base}/api/auth/oauth/${provider}/start?redirect=${encodeURIComponent(redirect)}`
}

export function getShareUrl(inviteCode: string): string {
  const isTauri = isTauriRuntime()
  const base = (isTauri ? (apiBase || 'https://travelme.azhi.moe') : window.location.origin).replace(/\/$/, '')
  return `${base}/?join=${encodeURIComponent(inviteCode.trim().toUpperCase())}`
}

export function getWsUrl(tripId: string): string {
  const token = getToken() || ''
  if (apiBase) {
    const wsBase = apiBase.replace(/^http/, 'ws')
    return `${wsBase}/ws/trips/${tripId}?token=${encodeURIComponent(token)}`
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}/ws/trips/${tripId}?token=${encodeURIComponent(token)}`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  }
  if (token)
    headers.Authorization = `Bearer ${token}`

  const res = await fetch(`${apiBase}${path}`, {
    ...init,
    headers,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok)
    throw new Error(data.error || `请求失败 (${res.status})`)
  return data as T
}

export const api = {
  register(body: { email: string, password: string, name: string }) {
    return request<{ token: string, user: UserPublic }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  login(body: { email: string, password: string }) {
    return request<{ token: string, user: UserPublic }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  me() {
    return request<{ user: UserPublic }>('/api/auth/me')
  },
  updateProfile(body: { name?: string, avatarColor?: string, avatarUrl?: string }) {
    return request<{ user: UserPublic }>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  },
  uploadMedia(dataUrl: string) {
    return request<{ id: string, url: string }>('/api/media', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    })
  },
  oauthProviders() {
    return request<{ providers: Record<'github' | 'google' | 'apple', boolean> }>('/api/auth/providers')
  },
  async listTrips(): Promise<{ trips: TripDTO[], offline?: boolean }> {
    try {
      const res = await request<{ trips: TripDTO[] }>('/api/trips')
      localStorage.setItem(CACHE_TRIPS_KEY, JSON.stringify(res.trips))
      return res
    }
    catch (err) {
      const cached = localStorage.getItem(CACHE_TRIPS_KEY)
      if (cached)
        return { trips: JSON.parse(cached) as TripDTO[], offline: true }
      throw err
    }
  },
  createTrip(body: Record<string, unknown>) {
    return request<{ trip: TripDTO }>('/api/trips', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  getTripInvitePreview(inviteCode: string) {
    return request<{ preview: TripInvitePreviewDTO }>(`/api/trips/invite/${encodeURIComponent(inviteCode.trim().toUpperCase())}`)
  },
  joinTrip(inviteCode: string) {
    return request<{ trip: TripDTO }>('/api/trips/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    })
  },
  async getTrip(id: string): Promise<{ trip: TripDetailDTO, offline?: boolean }> {
    const cacheKey = `travelme_cache_trip_${id}`
    try {
      const res = await request<{ trip: TripDetailDTO }>(`/api/trips/${id}`)
      localStorage.setItem(cacheKey, JSON.stringify(res.trip))
      return res
    }
    catch (err) {
      const cached = localStorage.getItem(cacheKey)
      if (cached)
        return { trip: JSON.parse(cached) as TripDetailDTO, offline: true }
      throw err
    }
  },
  updateTrip(id: string, body: Record<string, unknown>) {
    return request<{ trip: TripDTO }>(`/api/trips/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  },
  deleteTrip(id: string) {
    return request<{ ok: boolean }>(`/api/trips/${id}`, { method: 'DELETE' })
  },
  createItem(tripId: string, body: Record<string, unknown>) {
    return request<{ item: ItineraryItemDTO }>(`/api/trips/${tripId}/items`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  updateItem(tripId: string, itemId: string, body: Record<string, unknown>) {
    return request<{ item: ItineraryItemDTO }>(`/api/trips/${tripId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  },
  deleteItem(tripId: string, itemId: string) {
    return request<{ ok: boolean }>(`/api/trips/${tripId}/items/${itemId}`, { method: 'DELETE' })
  },
  reorderItems(tripId: string, items: Array<{ id: string, dayIndex: number, sortOrder: number }>) {
    return request<{ ok: boolean }>(`/api/trips/${tripId}/items/reorder`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    })
  },
  createExpense(tripId: string, body: Record<string, unknown>) {
    return request<{ expense: ExpenseDTO }>(`/api/trips/${tripId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  deleteExpense(tripId: string, expenseId: string) {
    return request<{ ok: boolean }>(`/api/trips/${tripId}/expenses/${expenseId}`, { method: 'DELETE' })
  },
  createChecklist(tripId: string, body: Record<string, unknown>) {
    return request<{ item: ChecklistItemDTO }>(`/api/trips/${tripId}/checklists`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  updateChecklist(tripId: string, itemId: string, body: Record<string, unknown>) {
    return request<{ item: ChecklistItemDTO }>(`/api/trips/${tripId}/checklists/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  },
  deleteChecklist(tripId: string, itemId: string) {
    return request<{ ok: boolean }>(`/api/trips/${tripId}/checklists/${itemId}`, { method: 'DELETE' })
  },
  aiStatus() {
    return request<AiStatusDTO>('/api/ai/status')
  },
  aiGenerateItinerary(tripId: string, body: { preferences: string, pace: 'relaxed' | 'balanced' | 'packed', replaceExisting: boolean }) {
    return request<{ items: ItineraryItemDTO[] }>(`/api/trips/${tripId}/ai/generate-itinerary`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  aiParseBooking(tripId: string, text: string) {
    return request<{ items: ItineraryItemDTO[] }>(`/api/trips/${tripId}/ai/parse-booking`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    })
  },
  aiChat(tripId: string, body: { message: string, history: Array<{ role: 'user' | 'assistant', content: string }> }) {
    return request<{ reply: string }>(`/api/trips/${tripId}/ai/chat`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  searchPlaces(q: string, options?: { near?: string, countryCode?: string }) {
    const params = new URLSearchParams({ q })
    if (options?.near)
      params.set('near', options.near)
    if (options?.countryCode)
      params.set('countryCode', options.countryCode)
    return request<{ results: PlaceSearchResultDTO[] }>(`/api/map/search?${params.toString()}`)
  },
  getRouteSegment(body: {
    from: { lat: number, lng: number }
    to: { lat: number, lng: number }
    mode: TransitMode
  }) {
    return request<{ route: RouteSegmentDTO }>('/api/map/route', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  getExchangeRates() {
    return request<ExchangeRatesDTO>('/api/map/rates')
  },
  getDestinationMeta(q: string) {
    const params = new URLSearchParams({ q })
    return request<{ meta: DestinationMetaDTO | null }>(`/api/map/destination-meta?${params.toString()}`)
  },
  getDestinationPhoto(destination: string) {
    const params = new URLSearchParams({ destination })
    return request<DestinationPhotoDTO>(`/api/map/destination-photo?${params.toString()}`)
  },
}
