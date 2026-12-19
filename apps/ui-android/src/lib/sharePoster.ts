import type { TripDetailDTO, TripMemberPreviewDTO, UserPublic } from '@travelme/shared'
import { getShareUrl, resolveMediaUrl } from '@travelme/client-core'
import { getTripDayCount } from '@travelme/shared'
import QRCode from 'qrcode'
import { COVER_THEMES, getTripCountdownText } from './constants'

const CARD_W = 750
const PAD = 32
const INNER_W = CARD_W - PAD * 2
const DPR = 2
const FONT_FAMILY = '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif'
const MONO_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'

function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  if (!url)
    return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timer = window.setTimeout(() => resolve(null), 6000)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    img.src = url
  })
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number],
) {
  const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r]
  ctx.beginPath()
  ctx.moveTo(x + tl, y)
  ctx.lineTo(x + w - tr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr)
  ctx.lineTo(x + w, y + h - br)
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h)
  ctx.lineTo(x + bl, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl)
  ctx.lineTo(x, y + tl)
  ctx.quadraticCurveTo(x, y, x + tl, y)
  ctx.closePath()
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const imgRatio = img.width / img.height
  const boxRatio = w / h
  let sx = 0
  let sy = 0
  let sw = img.width
  let sh = img.height
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio
    sx = (img.width - sw) / 2
  }
  else {
    sh = img.width / boxRatio
    sy = (img.height - sh) / 2
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean)
    return []
  const lines: string[] = []
  let current = ''
  for (const ch of Array.from(clean)) {
    const test = current + ch
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current)
      current = ch
      if (lines.length === maxLines) {
        let last = lines[lines.length - 1]
        while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth)
          last = last.slice(0, -1)
        lines[lines.length - 1] = `${last}…`
        return lines
      }
    }
    else {
      current = test
    }
  }
  if (current)
    lines.push(current)
  return lines
}

function parseGradientStops(gradient: string): [string, string] {
  const matches = gradient.match(/#[0-9A-F]{6}/gi)
  if (matches && matches.length >= 2)
    return [matches[0], matches[1]]
  return ['#273B47', '#3E5866']
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  member: Pick<TripMemberPreviewDTO, 'name' | 'avatarColor'>,
  img: HTMLImageElement | null,
  ringColor?: string,
) {
  ctx.save()
  if (ringColor) {
    ctx.beginPath()
    ctx.arc(x, y, radius + 3, 0, Math.PI * 2)
    ctx.fillStyle = ringColor
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.closePath()
  ctx.fillStyle = member.avatarColor || '#0EA5E9'
  ctx.fill()
  ctx.clip()

  if (img) {
    drawImageCover(ctx, img, x - radius, y - radius, radius * 2, radius * 2)
  }
  else {
    const initial = (member.name || '旅').trim().slice(0, 1).toUpperCase() || '旅'
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `600 ${Math.round(radius * 0.92)}px ${FONT_FAMILY}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(initial, x, y + 1)
  }
  ctx.restore()
}

export interface GeneratedSharePoster {
  dataUrl: string
  blob: Blob | null
  shareUrl: string
  fileName: string
}

export async function generateTripSharePoster(options: {
  trip: TripDetailDTO
  currentUser: UserPublic
  coverPhotoUrl?: string
}): Promise<GeneratedSharePoster> {
  const { trip, currentUser, coverPhotoUrl } = options
  const shareUrl = getShareUrl(trip.inviteCode)
  const totalDays = getTripDayCount(trip.startDate, trip.endDate)
  const countdown = getTripCountdownText(trip.startDate, trip.endDate)
  const theme = COVER_THEMES[trip.coverTheme] ?? COVER_THEMES.sky
  const [gradStart, gradEnd] = parseGradientStops(theme.gradient)

  const resolvedCover = resolveMediaUrl(coverPhotoUrl || trip.coverUrl)
  const previewMembers: TripMemberPreviewDTO[] = trip.members.slice(0, 4).map(m => ({
    id: m.user.id,
    name: m.user.name,
    avatarColor: m.user.avatarColor,
    avatarUrl: m.user.avatarUrl,
  }))
  const sharer: TripMemberPreviewDTO = {
    id: currentUser.id,
    name: currentUser.name,
    avatarColor: currentUser.avatarColor,
    avatarUrl: currentUser.avatarUrl,
  }

  // Load images & generate QR in parallel
  const qrCanvas = document.createElement('canvas')
  const [coverImg, sharerImg, memberImgs] = await Promise.all([
    loadImageSafe(resolvedCover),
    loadImageSafe(resolveMediaUrl(sharer.avatarUrl)),
    Promise.all(previewMembers.map(m => loadImageSafe(resolveMediaUrl(m.avatarUrl)))),
    QRCode.toCanvas(qrCanvas, shareUrl, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#141518',
        light: '#FFFFFF',
      },
    }),
  ])

  // Pre-measure dynamic text blocks
  const measureCanvas = document.createElement('canvas')
  const mctx = measureCanvas.getContext('2d')!
  const contentX = PAD + 34
  const contentW = INNER_W - 68

  mctx.font = `700 38px ${FONT_FAMILY}`
  const titleLines = wrapText(mctx, trip.title, contentW, 2)

  mctx.font = `400 22px ${FONT_FAMILY}`
  const notesText = (trip.notes || '').trim()
  const noteLines = notesText ? wrapText(mctx, notesText, contentW - 36, 3) : []

  const highlights = trip.items.slice(0, 4)

  // Vertical layout calculation
  const heroH = 380
  const titleBlockH = titleLines.length * 48 + 14 + 34 // title + gap + metadata pills
  const notesBlockH = noteLines.length > 0 ? (noteLines.length * 32 + 32 + 18) : 0
  const planHeaderH = 34
  const planItemsH = highlights.length > 0 ? highlights.length * 42 + (highlights.length - 1) * 8 : 54
  const planBlockH = planHeaderH + 12 + planItemsH + 24
  const userRowH = 68
  const stubH = 236
  const footerBrandH = 54

  const bodyPadTop = 34
  const bodyPadBottom = 26
  const cardH = heroH + bodyPadTop + titleBlockH + 22 + notesBlockH + planBlockH + userRowH + bodyPadBottom + stubH + footerBrandH
  const totalH = cardH + PAD * 2

  const canvas = document.createElement('canvas')
  canvas.width = CARD_W * DPR
  canvas.height = totalH * DPR
  const ctx = canvas.getContext('2d')!
  ctx.scale(DPR, DPR)

  // Outer airy background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, totalH)
  bgGrad.addColorStop(0, '#EDF4F9')
  bgGrad.addColorStop(0.45, '#F5F6F8')
  bgGrad.addColorStop(1, '#F2F4F7')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, CARD_W, totalH)

  // Main Card with soft drop shadow
  const cardX = PAD
  const cardY = PAD
  ctx.save()
  ctx.shadowColor = 'rgba(20, 21, 24, 0.12)'
  ctx.shadowBlur = 36
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 14
  roundRectPath(ctx, cardX, cardY, INNER_W, cardH, 32)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.restore()

  // Clip card shape
  ctx.save()
  roundRectPath(ctx, cardX, cardY, INNER_W, cardH, 32)
  ctx.clip()

  // 1. Hero cover image
  ctx.save()
  roundRectPath(ctx, cardX, cardY, INNER_W, heroH, [32, 32, 0, 0])
  ctx.clip()

  const heroGrad = ctx.createLinearGradient(cardX, cardY, cardX + INNER_W, cardY + heroH)
  heroGrad.addColorStop(0, gradStart)
  heroGrad.addColorStop(1, gradEnd)
  ctx.fillStyle = heroGrad
  ctx.fillRect(cardX, cardY, INNER_W, heroH)

  if (coverImg) {
    drawImageCover(ctx, coverImg, cardX, cardY, INNER_W, heroH)
  }
  else {
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.font = `700 120px ${MONO_FAMILY}`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText((trip.countryCode || 'TR').toUpperCase(), cardX + INNER_W - 28, cardY + heroH / 2)
  }

  // Dark vignette overlay for readable pills
  const scrim = ctx.createLinearGradient(cardX, cardY, cardX, cardY + heroH)
  scrim.addColorStop(0, 'rgba(20, 21, 24, 0.34)')
  scrim.addColorStop(0.45, 'rgba(20, 21, 24, 0.08)')
  scrim.addColorStop(1, 'rgba(20, 21, 24, 0.72)')
  ctx.fillStyle = scrim
  ctx.fillRect(cardX, cardY, INNER_W, heroH)

  // Top-left brand chip
  ctx.font = `600 18px ${FONT_FAMILY}`
  const brandLabel = 'TravelMe · 协作路书'
  const brandChipW = ctx.measureText(brandLabel).width + 32
  roundRectPath(ctx, cardX + 24, cardY + 24, brandChipW, 38, 19)
  ctx.fillStyle = 'rgba(20, 21, 24, 0.42)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(brandLabel, cardX + 40, cardY + 43)

  // Top-right scope badge
  const scopeLabel = trip.scope === 'international' ? '出境探索' : '国内漫游'
  const scopeW = ctx.measureText(scopeLabel).width + 30
  roundRectPath(ctx, cardX + INNER_W - 24 - scopeW, cardY + 24, scopeW, 38, 19)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.fill()
  ctx.fillStyle = '#141518'
  ctx.fillText(scopeLabel, cardX + INNER_W - 24 - scopeW + 15, cardY + 43)

  // Bottom destination + countdown overlay
  ctx.font = `600 22px ${FONT_FAMILY}`
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.fillText(`目的地 · ${trip.destination}`, cardX + 28, cardY + heroH - 26)

  ctx.font = `500 18px ${FONT_FAMILY}`
  const cdW = ctx.measureText(countdown.text).width + 28
  roundRectPath(ctx, cardX + INNER_W - 24 - cdW, cardY + heroH - 56, cdW, 34, 17)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(countdown.text, cardX + INNER_W - 24 - cdW / 2, cardY + heroH - 39)
  ctx.restore()

  // 2. Title & Date Meta
  let y = cardY + heroH + bodyPadTop
  ctx.fillStyle = '#141518'
  ctx.font = `700 38px ${FONT_FAMILY}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  for (const line of titleLines) {
    ctx.fillText(line, contentX, y)
    y += 48
  }
  y += 14

  const dateLabel = `${trip.startDate.replace(/-/g, '.')} – ${trip.endDate.slice(5).replace(/-/g, '.')}`
  const statsChips = [
    dateLabel,
    `${totalDays} 天`,
    trip.items.length > 0 ? `${trip.items.length} 项计划` : '规划中',
  ]
  let chipX = contentX
  ctx.font = `500 18px ${FONT_FAMILY}`
  for (const label of statsChips) {
    const w = ctx.measureText(label).width + 26
    roundRectPath(ctx, chipX, y, w, 34, 17)
    ctx.fillStyle = '#F3F4F6'
    ctx.fill()
    ctx.fillStyle = '#3F3F46'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, chipX + 13, y + 17.5)
    chipX += w + 10
  }
  y += 34 + 22

  // 3. Trip notes / description
  if (noteLines.length > 0) {
    const boxH = noteLines.length * 32 + 32
    roundRectPath(ctx, contentX, y, contentW, boxH, 18)
    ctx.fillStyle = '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = 'rgba(20, 21, 24, 0.06)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = '#475569'
    ctx.font = `400 22px ${FONT_FAMILY}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    let ny = y + 16
    for (const line of noteLines) {
      ctx.fillText(line, contentX + 18, ny)
      ny += 32
    }
    y += boxH + 18
  }

  // 4. Plan highlights
  ctx.fillStyle = '#6B7280'
  ctx.font = `600 18px ${FONT_FAMILY}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText('行程计划预览', contentX, y)
  if (trip.items.length > highlights.length) {
    ctx.textAlign = 'right'
    ctx.font = `500 17px ${FONT_FAMILY}`
    ctx.fillStyle = '#9CA3AF'
    ctx.fillText(`共 ${trip.items.length} 项安排`, contentX + contentW, y + 1)
  }
  y += planHeaderH + 12

  if (highlights.length > 0) {
    for (const item of highlights) {
      roundRectPath(ctx, contentX, y, contentW, 42, 12)
      ctx.fillStyle = '#F5F6F8'
      ctx.fill()

      const dayTag = `D${item.dayIndex + 1}`
      roundRectPath(ctx, contentX + 10, y + 8, 46, 26, 8)
      ctx.fillStyle = '#141518'
      ctx.fill()
      ctx.fillStyle = '#FFFFFF'
      ctx.font = `600 15px ${MONO_FAMILY}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(dayTag, contentX + 33, y + 21.5)

      ctx.fillStyle = '#1F2937'
      ctx.font = `500 19px ${FONT_FAMILY}`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const itemText = wrapText(ctx, item.title, contentW - 82, 1)[0] || item.title
      ctx.fillText(itemText, contentX + 68, y + 21.5)
      y += 42 + 8
    }
    y += 16
  }
  else {
    roundRectPath(ctx, contentX, y, contentW, 54, 14)
    ctx.fillStyle = '#F5F6F8'
    ctx.fill()
    ctx.fillStyle = '#6B7280'
    ctx.font = `400 19px ${FONT_FAMILY}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('行程正在共创中，加入后一起安排每日路线与预算', contentX + 18, y + 27)
    y += 54 + 24
  }

  // 5. Sharer / User & Members row
  const avatarR = 24
  drawAvatar(ctx, contentX + avatarR, y + userRowH / 2, avatarR, sharer, sharerImg)
  ctx.fillStyle = '#141518'
  ctx.font = `600 21px ${FONT_FAMILY}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(sharer.name, contentX + avatarR * 2 + 14, y + 11)
  ctx.fillStyle = '#6B7280'
  ctx.font = `400 17px ${FONT_FAMILY}`
  ctx.fillText('邀请你一起加入这场旅行', contentX + avatarR * 2 + 14, y + 38)

  // Overlapping member avatars on the right
  const stackRight = contentX + contentW
  const stackCount = previewMembers.length
  const memberText = `${trip.members.length} 人同行`
  ctx.font = `500 17px ${FONT_FAMILY}`
  ctx.fillStyle = '#6B7280'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(memberText, stackRight, y + userRowH / 2)

  const memberTextW = ctx.measureText(memberText).width
  const stackEndX = stackRight - memberTextW - 14 - 18
  for (let i = stackCount - 1; i >= 0; i--) {
    drawAvatar(
      ctx,
      stackEndX - (stackCount - 1 - i) * 24,
      y + userRowH / 2,
      17,
      previewMembers[i],
      memberImgs[i],
      '#FFFFFF',
    )
  }

  y += userRowH + bodyPadBottom

  // 6. Dashed boarding-pass divider + subtle stub tint
  ctx.fillStyle = '#FAFBFC'
  ctx.fillRect(cardX, y, INNER_W, stubH + footerBrandH)

  ctx.save()
  ctx.setLineDash([8, 8])
  ctx.strokeStyle = 'rgba(20, 21, 24, 0.14)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cardX + 24, y)
  ctx.lineTo(cardX + INNER_W - 24, y)
  ctx.stroke()
  ctx.restore()

  // 7. Ticket stub: Prominent invite code (left) + QR code (right)
  const stubCenterY = y + stubH / 2 + 4
  const qrBoxSize = 172
  const qrBoxX = contentX + contentW - qrBoxSize
  const qrBoxY = stubCenterY - qrBoxSize / 2 - 12

  // Left side: Invite code clearly emphasized for users who don't scan QR
  const leftW = qrBoxX - contentX - 28
  ctx.fillStyle = '#141518'
  ctx.font = `700 22px ${FONT_FAMILY}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText('扫码或输入邀请码加入', contentX, qrBoxY + 2)

  ctx.fillStyle = '#6B7280'
  ctx.font = `400 17px ${FONT_FAMILY}`
  ctx.fillText('相机 / 微信扫码打开行程预览并加入', contentX, qrBoxY + 34)

  // Invite code pill box
  const codeBoxY = qrBoxY + 74
  const codeBoxH = 74
  roundRectPath(ctx, contentX, codeBoxY, Math.min(leftW, 330), codeBoxH, 16)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = 'rgba(20, 21, 24, 0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#9CA3AF'
  ctx.font = `500 13px ${FONT_FAMILY}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText('行程邀请码', contentX + 18, codeBoxY + 12)

  ctx.fillStyle = '#141518'
  ctx.font = `700 28px ${MONO_FAMILY}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.fillText(trip.inviteCode, contentX + 18, codeBoxY + codeBoxH - 11)

  ctx.fillStyle = '#6B7280'
  ctx.font = `400 15px ${FONT_FAMILY}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText('不喜欢扫码？打开 TravelMe 输入此码即可', contentX, codeBoxY + codeBoxH + 14)

  // Right side: QR card
  ctx.save()
  ctx.shadowColor = 'rgba(20, 21, 24, 0.08)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 6
  roundRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 20)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.restore()

  ctx.drawImage(qrCanvas, qrBoxX + 12, qrBoxY + 12, qrBoxSize - 24, qrBoxSize - 24)
  ctx.fillStyle = '#6B7280'
  ctx.font = `500 15px ${FONT_FAMILY}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText('扫一扫查看行程', qrBoxX + qrBoxSize / 2, qrBoxY + qrBoxSize + 10)

  // 8. Footer brand bar
  const footerY = y + stubH
  ctx.fillStyle = '#9CA3AF'
  ctx.font = `500 15px ${FONT_FAMILY}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('由 TravelMe 生成 · 多人实时协作旅行规划', cardX + INNER_W / 2, footerY + footerBrandH / 2 - 4)

  ctx.restore()

  // Ticket side notches punched out over background
  const notchY = cardY + cardH - stubH - footerBrandH
  ctx.fillStyle = '#F3F5F7'
  ctx.beginPath()
  ctx.arc(cardX, notchY, 14, 0, Math.PI * 2)
  ctx.arc(cardX + INNER_W, notchY, 14, 0, Math.PI * 2)
  ctx.fill()

  const dataUrl = canvas.toDataURL('image/png')
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(b => resolve(b), 'image/png'))
  const safeName = trip.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 32) || 'travelme-trip'

  return {
    dataUrl,
    blob,
    shareUrl,
    fileName: `${safeName}-邀请海报.png`,
  }
}
