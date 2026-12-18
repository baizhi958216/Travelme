import type { PlaceSearchResultDTO } from '@travelme/shared'
import { Check, Loader2, MapPin, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { searchPlacesSmart } from '../../lib/googleMaps'

interface PlaceSearchInputProps {
  value: string
  lat: number | null
  lng: number | null
  near?: string
  countryCode?: string
  placeholder?: string
  compact?: boolean
  onChangeText: (text: string) => void
  onSelectPlace: (place: PlaceSearchResultDTO) => void
  onClearCoords?: () => void
}

export function PlaceSearchInput({
  value,
  lat,
  lng,
  near,
  countryCode,
  placeholder = '搜索地点名称，自动获取地图坐标',
  compact = false,
  onChangeText,
  onSelectPlace,
  onClearCoords,
}: PlaceSearchInputProps) {
  const [results, setResults] = useState<PlaceSearchResultDTO[]>([])
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node))
        setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  async function runSearch(query: string) {
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      setOpen(false)
      return
    }
    setSearching(true)
    setOpen(true)
    try {
      const results = await searchPlacesSmart(trimmed, { near, countryCode })
      setResults(results)
    }
    catch {
      setResults([])
    }
    finally {
      setSearching(false)
    }
  }

  function handleInputChange(next: string) {
    onChangeText(next)
    if (timerRef.current)
      window.clearTimeout(timerRef.current)
    if (next.trim().length >= 2) {
      timerRef.current = window.setTimeout(() => {
        runSearch(next)
      }, 420)
    }
    else {
      setResults([])
      setOpen(false)
    }
  }

  const hasCoords = lat != null && lng != null

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={e => handleInputChange(e.target.value)}
          onFocus={() => {
            if (results.length > 0)
              setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              runSearch(value)
            }
          }}
          placeholder={placeholder}
          className={`min-w-0 flex-1 border-0 bg-transparent p-0 outline-none placeholder:text-subtle/70 placeholder:font-normal ${
            compact
              ? 'text-xs text-ink font-medium'
              : 'mt-0.5 text-sm text-ink font-semibold'
          }`}
        />

        {hasCoords && (
          <span
            title={`已定位: ${lat.toFixed(4)}, ${lng.toFixed(4)}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] text-[#059669] font-semibold"
          >
            <Check className="h-2.5 w-2.5" />
            已定位
            {onClearCoords && (
              <button
                type="button"
                onClick={onClearCoords}
                aria-label="清除坐标"
                className="ml-0.5 flex cursor-pointer items-center border-0 bg-transparent p-0 text-[#059669]/70 hover:text-[#059669]"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            )}
          </span>
        )}

        <button
          type="button"
          onClick={() => runSearch(value)}
          disabled={searching || !value.trim()}
          title="搜索地点并定位"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 rounded-full bg-canvas px-2.5 py-1 text-[11px] text-ink font-semibold transition disabled:cursor-not-allowed hover:bg-obsidian hover:text-white disabled:opacity-40"
        >
          {searching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Search className="h-3 w-3" />}
          <span>定位</span>
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-60 overflow-y-auto border border-border rounded-2xl bg-surface p-1.5 shadow-[0_14px_34px_rgba(17,17,17,0.14)]">
          {searching
            ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>正在搜索地图坐标...</span>
                </div>
              )
            : results.length === 0
              ? (
                  <div className="px-3 py-3 text-center text-xs text-muted">
                    未找到匹配地点，可尝试加上城市名后重新点击「定位」
                  </div>
                )
              : (
                  results.map(place => (
                    <button
                      key={`${place.lat}-${place.lng}-${place.displayName}`}
                      type="button"
                      onClick={() => {
                        onSelectPlace(place)
                        setOpen(false)
                      }}
                      className="w-full flex cursor-pointer items-start gap-2.5 border-0 rounded-xl bg-transparent px-2.5 py-2 text-left transition hover:bg-canvas"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-skyaccent" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs text-ink font-semibold">{place.name}</div>
                        <div className="truncate text-[11px] text-muted">{place.address}</div>
                      </div>
                    </button>
                  ))
                )}
        </div>
      )}
    </div>
  )
}
