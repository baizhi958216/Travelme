import type { ExchangeRatesDTO } from '@travelme/shared'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

const RATES_STORAGE_KEY = 'travelme_live_rates_v1'
const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour client-side TTL

let cachedData: { data: ExchangeRatesDTO, fetchedAt: number } | null = null
let inflight: Promise<ExchangeRatesDTO | null> | null = null

function loadStoredRates(): ExchangeRatesDTO | null {
  try {
    const raw = localStorage.getItem(RATES_STORAGE_KEY)
    if (!raw)
      return null
    return JSON.parse(raw) as ExchangeRatesDTO
  }
  catch {
    return null
  }
}

async function fetchRatesOnce(): Promise<ExchangeRatesDTO | null> {
  if (cachedData && Date.now() - cachedData.fetchedAt < CACHE_TTL_MS)
    return cachedData.data
  if (inflight)
    return inflight

  inflight = api.getExchangeRates()
    .then((res) => {
      cachedData = { data: res, fetchedAt: Date.now() }
      try {
        localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(res))
      }
      catch {
        // ignore storage errors
      }
      return res
    })
    .catch(() => cachedData?.data ?? loadStoredRates())
    .finally(() => {
      inflight = null
    })

  return inflight
}

export function useExchangeRates() {
  const [rates, setRates] = useState<ExchangeRatesDTO | null>(() => cachedData?.data ?? loadStoredRates())
  const [loading, setLoading] = useState(!cachedData)

  useEffect(() => {
    let active = true
    fetchRatesOnce()
      .then((res) => {
        if (active && res)
          setRates(res)
      })
      .finally(() => {
        if (active)
          setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return {
    ratesToCNY: rates?.ratesToCNY ?? null,
    source: rates?.source ?? 'fallback',
    updatedAt: rates?.updatedAt ?? null,
    loading,
  }
}
