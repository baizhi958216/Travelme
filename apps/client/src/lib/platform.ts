import { isTauriRuntime } from './api'

/**
 * Detect whether the app is running on iOS / iPadOS (Web or Tauri WKWebView).
 */
export function isIosDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined')
    return false

  const ua = navigator.userAgent || ''
  if (/iPhone|iPad|iPod/i.test(ua))
    return true

  // iPadOS 13+ reports Macintosh in UA with multi-touch support
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    return true

  return false
}

/**
 * Apply the `tm-ios` class on <html> when running on iOS/iPadOS so CSS can
 * activate the iOS Liquid Glass material layer for inputs, buttons, sheets, and dock.
 */
export function applyPlatformClass(): void {
  if (typeof document === 'undefined')
    return

  if (isIosDevice()) {
    document.documentElement.classList.add('tm-ios')
    return
  }

  if (isTauriRuntime()) {
    import('@tauri-apps/api/core')
      .then(({ invoke }) => invoke<string>('app_platform'))
      .then((platform) => {
        if (platform === 'ios')
          document.documentElement.classList.add('tm-ios')
      })
      .catch(() => {})
  }
}
