import { useEffect, useState } from 'react'
import { api, resolveMediaUrl } from '../lib/api'

const PHOTO_STORAGE_KEY = 'travelme_dest_photos_v1'
const memoryCache = new Map<string, string>()
const inflight = new Map<string, Promise<string>>()

function loadStorageCache(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PHOTO_STORAGE_KEY)
    if (!raw)
      return {}
    return JSON.parse(raw) as Record<string, string>
  }
  catch {
    return {}
  }
}

function saveStoragePhoto(key: string, url: string) {
  try {
    const map = loadStorageCache()
    const keys = Object.keys(map)
    if (keys.length > 80)
      delete map[keys[0]]
    map[key] = url
    localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(map))
  }
  catch {
    // ignore quota errors
  }
}

function getCachedPhoto(key: string): string | undefined {
  if (memoryCache.has(key))
    return memoryCache.get(key)
  const stored = loadStorageCache()[key]
  if (stored !== undefined) {
    memoryCache.set(key, stored)
    return stored
  }
  return undefined
}

async function fetchDestinationPhoto(destination: string): Promise<string> {
  const key = destination.trim().toLowerCase()
  if (!key)
    return ''

  const cached = getCachedPhoto(key)
  if (cached !== undefined)
    return cached

  const existing = inflight.get(key)
  if (existing)
    return existing

  const promise = api.getDestinationPhoto(destination.trim())
    .then((res) => {
      const url = res.url || ''
      memoryCache.set(key, url)
      if (url)
        saveStoragePhoto(key, url)
      return url
    })
    .catch(() => '')
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, promise)
  return promise
}

export function useDestinationPhoto(destination: string, explicitUrl?: string): string {
  const trimmedExplicit = resolveMediaUrl(explicitUrl)
  const key = destination.trim().toLowerCase()

  const [url, setUrl] = useState<string>(() => {
    if (trimmedExplicit)
      return trimmedExplicit
    return (key && getCachedPhoto(key)) || ''
  })

  useEffect(() => {
    if (trimmedExplicit) {
      setUrl(trimmedExplicit)
      return
    }
    if (!key) {
      setUrl('')
      return
    }
    const cached = getCachedPhoto(key)
    if (cached !== undefined) {
      setUrl(cached)
      return
    }
    let active = true
    fetchDestinationPhoto(destination).then((resolved) => {
      if (active)
        setUrl(resolved)
    })
    return () => {
      active = false
    }
  }, [destination, key, trimmedExplicit])

  return url
}
