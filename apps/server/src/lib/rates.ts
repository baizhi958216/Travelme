import type { ExchangeRatesDTO } from '@travelme/shared'
import { CURRENCIES } from '@travelme/shared'

const CACHE_TTL_MS = 6 * 60 * 60 * 1000 // 6 hours

let cachedRates: { data: ExchangeRatesDTO, expiresAt: number } | null = null
let inflightPromise: Promise<ExchangeRatesDTO> | null = null

function buildFallbackRates(): ExchangeRatesDTO {
  const ratesToCNY: Record<string, number> = {}
  for (const c of CURRENCIES)
    ratesToCNY[c.code] = c.rateToCNY
  return {
    base: 'CNY',
    ratesToCNY,
    source: 'fallback',
    updatedAt: new Date().toISOString(),
  }
}

async function fetchFromOpenErApi(): Promise<Record<string, number> | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/CNY', {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok)
      return null
    const data = (await res.json()) as { result?: string, rates?: Record<string, number> }
    if (data.result !== 'success' || !data.rates)
      return null

    const ratesToCNY: Record<string, number> = { CNY: 1 }
    for (const [code, perCny] of Object.entries(data.rates)) {
      if (typeof perCny === 'number' && Number.isFinite(perCny) && perCny > 0)
        ratesToCNY[code.toUpperCase()] = Number((1 / perCny).toFixed(8))
    }
    return Object.keys(ratesToCNY).length > 5 ? ratesToCNY : null
  }
  catch {
    return null
  }
  finally {
    clearTimeout(timer)
  }
}

async function fetchFromFrankfurter(): Promise<Record<string, number> | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch('https://api.frankfurter.app/latest?from=CNY', {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok)
      return null
    const data = (await res.json()) as { rates?: Record<string, number> }
    if (!data.rates)
      return null

    const ratesToCNY: Record<string, number> = { CNY: 1 }
    for (const [code, perCny] of Object.entries(data.rates)) {
      if (typeof perCny === 'number' && Number.isFinite(perCny) && perCny > 0)
        ratesToCNY[code.toUpperCase()] = Number((1 / perCny).toFixed(8))
    }
    return Object.keys(ratesToCNY).length > 5 ? ratesToCNY : null
  }
  catch {
    return null
  }
  finally {
    clearTimeout(timer)
  }
}

export async function getLiveExchangeRates(): Promise<ExchangeRatesDTO> {
  if (cachedRates && Date.now() < cachedRates.expiresAt)
    return cachedRates.data

  if (inflightPromise)
    return inflightPromise

  inflightPromise = (async () => {
    const liveMap = (await fetchFromOpenErApi()) ?? (await fetchFromFrankfurter())
    if (liveMap) {
      // Ensure every built-in currency exists in the map even if upstream omits a minor currency
      for (const c of CURRENCIES) {
        if (!liveMap[c.code])
          liveMap[c.code] = c.rateToCNY
      }
      const result: ExchangeRatesDTO = {
        base: 'CNY',
        ratesToCNY: liveMap,
        source: 'live',
        updatedAt: new Date().toISOString(),
      }
      cachedRates = { data: result, expiresAt: Date.now() + CACHE_TTL_MS }
      return result
    }

    // If upstream fails but we have stale cached live rates, keep serving them briefly
    if (cachedRates)
      return cachedRates.data

    return buildFallbackRates()
  })().finally(() => {
    inflightPromise = null
  })

  return inflightPromise
}
