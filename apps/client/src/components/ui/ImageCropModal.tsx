import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SheetModal } from './SheetModal'

interface ImageCropModalProps {
  title: string
  subtitle?: string
  file: File
  aspect?: number
  shape?: 'circle' | 'rect'
  outputWidth?: number
  outputHeight?: number
  quality?: number
  confirmText?: string
  submitting?: boolean
  onCancel: () => void
  onConfirm: (dataUrl: string) => void | Promise<void>
}

interface Offset {
  x: number
  y: number
}

const MIN_ZOOM = 1
const MAX_ZOOM = 3
const STAGE_MAX_WIDTH = 420

function exportCroppedDataUrl(
  img: HTMLImageElement,
  cropWidth: number,
  cropHeight: number,
  scale: number,
  offset: Offset,
  outputWidth: number,
  outputHeight: number,
  quality: number,
): string {
  const canvas = document.createElement('canvas')
  canvas.width = outputWidth
  canvas.height = outputHeight
  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('浏览器不支持图片裁剪')

  const displayedW = img.naturalWidth * scale
  const displayedH = img.naturalHeight * scale
  const imgLeft = cropWidth / 2 - displayedW / 2 + offset.x
  const imgTop = cropHeight / 2 - displayedH / 2 + offset.y

  const srcX = Math.max(0, -imgLeft / scale)
  const srcY = Math.max(0, -imgTop / scale)
  const srcW = Math.min(img.naturalWidth - srcX, cropWidth / scale)
  const srcH = Math.min(img.naturalHeight - srcY, cropHeight / scale)

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outputWidth, outputHeight)

  const webp = canvas.toDataURL('image/webp', quality)
  if (webp.startsWith('data:image/webp'))
    return webp
  return canvas.toDataURL('image/jpeg', quality)
}

export function ImageCropModal({
  title,
  subtitle = '拖动调整位置，滑动缩放以获得最佳构图',
  file,
  aspect = 1,
  shape = 'circle',
  outputWidth = 256,
  outputHeight = 256,
  quality = 0.86,
  confirmText = '使用此图片',
  submitting = false,
  onCancel,
  onConfirm,
}: ImageCropModalProps) {
  const [objectUrl, setObjectUrl] = useState('')
  const [naturalSize, setNaturalSize] = useState<{ w: number, h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  const imgRef = useRef<HTMLImageElement | null>(null)
  const dragStartRef = useRef<{ pointerId: number, x: number, y: number, originX: number, originY: number } | null>(null)

  // Compute responsive crop viewport dimensions inside the stage
  const cropBox = useMemo(() => {
    const stageW = STAGE_MAX_WIDTH
    const stageH = shape === 'circle' ? 300 : 280
    const padding = shape === 'circle' ? 28 : 20
    const maxW = stageW - padding * 2
    const maxH = stageH - padding * 2

    let w = maxW
    let h = w / aspect
    if (h > maxH) {
      h = maxH
      w = h * aspect
    }
    return {
      stageW,
      stageH,
      w: Math.round(w),
      h: Math.round(h),
    }
  }, [aspect, shape])

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setObjectUrl(url)
    setNaturalSize(null)
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    setError('')
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])

  const baseScale = useMemo(() => {
    if (!naturalSize)
      return 1
    return Math.max(cropBox.w / naturalSize.w, cropBox.h / naturalSize.h)
  }, [naturalSize, cropBox.w, cropBox.h])

  const activeScale = baseScale * zoom

  const clampOffset = useCallback((next: Offset, nextZoom: number): Offset => {
    if (!naturalSize)
      return next
    const scale = baseScale * nextZoom
    const halfW = (naturalSize.w * scale) / 2
    const halfH = (naturalSize.h * scale) / 2
    const maxX = Math.max(0, halfW - cropBox.w / 2)
    const maxY = Math.max(0, halfH - cropBox.h / 2)
    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    }
  }, [naturalSize, baseScale, cropBox.w, cropBox.h])

  function handleZoomChange(nextZoom: number) {
    const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom))
    setZoom(clampedZoom)
    setOffset(prev => clampOffset(prev, clampedZoom))
  }

  function handleReset() {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!naturalSize)
      return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStartRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      originX: offset.x,
      originY: offset.y,
    }
    setDragging(true)
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const start = dragStartRef.current
    if (!start || start.pointerId !== e.pointerId)
      return
    const next = {
      x: start.originX + (e.clientX - start.x),
      y: start.originY + (e.clientY - start.y),
    }
    setOffset(clampOffset(next, zoom))
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null
      setDragging(false)
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    if (!naturalSize)
      return
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    handleZoomChange(zoom + delta)
  }

  async function handleConfirm() {
    const img = imgRef.current
    if (!img || !naturalSize)
      return
    setProcessing(true)
    setError('')
    try {
      const dataUrl = exportCroppedDataUrl(
        img,
        cropBox.w,
        cropBox.h,
        activeScale,
        offset,
        outputWidth,
        outputHeight,
        quality,
      )
      await onConfirm(dataUrl)
    }
    catch (err) {
      setError(err instanceof Error ? err.message : '裁剪图片失败，请重试')
    }
    finally {
      setProcessing(false)
    }
  }

  const busy = processing || submitting

  return (
    <SheetModal
      title={title}
      subtitle={subtitle}
      onClose={busy ? () => {} : onCancel}
      maxWidth={480}
      footer={(
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-11 d-btn-white flex-1 text-sm ring-1 ring-border"
          >
            取消
          </button>
          <button
            type="button"
            disabled={busy || !naturalSize}
            onClick={handleConfirm}
            className="h-11 d-btn-black flex-1 text-sm"
          >
            {busy ? '正在处理...' : confirmText}
          </button>
        </div>
      )}
    >
      <div className="flex flex-col gap-4">
        {/* Interactive Crop Stage */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          style={{ height: cropBox.stageH }}
          className={`relative w-full flex touch-none select-none items-center justify-center overflow-hidden rounded-[22px] bg-[#141518] ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {objectUrl && (
            <img
              ref={imgRef}
              src={objectUrl}
              alt="待裁剪图片"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget
                if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                  setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight })
                }
                else {
                  setError('无法读取该图片，请换一张重试')
                }
              }}
              onError={() => setError('图片格式不支持或已损坏')}
              style={
                naturalSize
                  ? {
                      width: naturalSize.w * activeScale,
                      height: naturalSize.h * activeScale,
                      transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                    }
                  : { opacity: 0 }
              }
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
            />
          )}

          {/* Translucent Mask & Crisp Crop Frame */}
          <div
            style={{
              width: cropBox.w,
              height: cropBox.h,
              boxShadow: '0 0 0 9999px rgba(10, 11, 14, 0.58)',
            }}
            className={`pointer-events-none relative z-10 border-2 border-white/90 ${
              shape === 'circle' ? 'rounded-full' : 'rounded-[18px]'
            }`}
          >
            {/* Subtle Rule-of-Thirds Grid for rectangular cover crops while dragging */}
            {shape === 'rect' && (
              <div
                className={`absolute inset-0 transition-opacity duration-200 ${
                  dragging ? 'opacity-100' : 'opacity-35'
                }`}
              >
                <div className="absolute bottom-0 left-1/3 top-0 w-px bg-white/45" />
                <div className="absolute bottom-0 left-2/3 top-0 w-px bg-white/45" />
                <div className="absolute left-0 right-0 top-1/3 h-px bg-white/45" />
                <div className="absolute left-0 right-0 top-2/3 h-px bg-white/45" />
              </div>
            )}
          </div>

          {!naturalSize && !error && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#141518] text-xs text-white/75">
              正在加载图片...
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-[#FEF2F2] px-3.5 py-2 text-xs text-[#DC2626]">
            {error}
          </div>
        )}

        {/* Zoom Controls */}
        <div className="flex items-center gap-3 rounded-2xl bg-canvas/85 px-3.5 py-2.5">
          <button
            type="button"
            disabled={!naturalSize || zoom <= MIN_ZOOM}
            onClick={() => handleZoomChange(zoom - 0.15)}
            aria-label="缩小"
            className="h-8 w-8 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-surface text-ink shadow-sm transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>

          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            disabled={!naturalSize}
            onChange={e => handleZoomChange(Number(e.target.value))}
            aria-label="缩放比例"
            className="h-1.5 flex-1 cursor-pointer accent-obsidian"
          />

          <button
            type="button"
            disabled={!naturalSize || zoom >= MAX_ZOOM}
            onClick={() => handleZoomChange(zoom + 0.15)}
            aria-label="放大"
            className="h-8 w-8 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-surface text-ink shadow-sm transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <span className="min-w-10 text-right text-xs text-muted font-semibold tabular-nums">
            {zoom.toFixed(1)}
            x
          </span>

          <button
            type="button"
            disabled={!naturalSize || (zoom === 1 && offset.x === 0 && offset.y === 0)}
            onClick={handleReset}
            title="重置位置"
            aria-label="重置位置"
            className="h-8 w-8 flex shrink-0 cursor-pointer items-center justify-center border-0 rounded-full bg-surface text-muted shadow-sm transition disabled:cursor-not-allowed hover:text-ink disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </SheetModal>
  )
}
