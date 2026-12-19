import { useCallback, useEffect, useRef } from 'react'

interface SwipeBackOptions {
  onBack: () => void
  edgeWidth?: number
  threshold?: number
  disabled?: boolean
}

/**
 * Direct-DOM 120Hz iOS edge swipe-back gesture:
 * - Mutates `el.style.transform` directly (zero React re-renders per frame)
 * - Uses `{ passive: false }` touchmove listener to lock out vertical scroll while swiping back
 */
export function useSwipeBack({
  onBack,
  edgeWidth = 40,
  threshold = 92,
  disabled = false,
}: SwipeBackOptions) {
  const targetRef = useRef<HTMLDivElement | null>(null)
  const onBackRef = useRef(onBack)
  onBackRef.current = onBack

  const reset = useCallback(() => {
    const el = targetRef.current
    if (el) {
      el.style.transition = ''
      el.style.transform = ''
      el.style.boxShadow = ''
    }
  }, [])

  useEffect(() => {
    const el = targetRef.current
    if (!el || disabled) {
      reset()
      return
    }

    let active = false
    let decided = false
    let exiting = false
    let startX = 0
    let startY = 0
    let startTime = 0
    let lastX = 0
    let exitTimer: number | null = null

    const onTouchStart = (e: TouchEvent) => {
      if (exiting || e.touches.length !== 1)
        return
      const t = e.touches[0]
      if (t.clientX > edgeWidth)
        return
      active = true
      decided = false
      startX = t.clientX
      startY = t.clientY
      lastX = t.clientX
      startTime = Date.now()
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!active || exiting || e.touches.length !== 1)
        return
      const t = e.touches[0]
      const dx = t.clientX - startX
      const dy = t.clientY - startY
      lastX = t.clientX

      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8)
          return
        if (dx > 0 && dx > Math.abs(dy) * 1.1) {
          decided = true
          el.style.transition = 'none'
          el.style.boxShadow = '-12px 0 32px rgba(20, 21, 24, 0.18)'
        }
        else {
          active = false
          return
        }
      }

      // Stop vertical rubber-band scrolling once edge swipe-back is engaged
      e.preventDefault()
      el.style.transform = `translate3d(${Math.max(0, dx)}px, 0, 0)`
    }

    const finish = () => {
      if (!active || exiting)
        return
      const dx = Math.max(0, lastX - startX)
      const dt = Math.max(1, Date.now() - startTime)
      const velocity = dx / dt
      const shouldPop = decided && (dx >= threshold || (velocity > 0.42 && dx > 32))

      active = false
      if (!decided)
        return
      decided = false

      el.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
      if (shouldPop) {
        exiting = true
        el.style.transform = `translate3d(${window.innerWidth || 420}px, 0, 0)`
        exitTimer = window.setTimeout(() => {
          exitTimer = null
          exiting = false
          reset()
          onBackRef.current()
        }, 210)
      }
      else {
        el.style.transform = 'translate3d(0px, 0, 0)'
        window.setTimeout(() => {
          if (!active && !exiting)
            reset()
        }, 230)
      }
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', finish, { passive: true })
    el.addEventListener('touchcancel', finish, { passive: true })

    return () => {
      if (exitTimer !== null)
        window.clearTimeout(exitTimer)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', finish)
      el.removeEventListener('touchcancel', finish)
      reset()
    }
  }, [disabled, edgeWidth, threshold, reset])

  return { targetRef, reset }
}
