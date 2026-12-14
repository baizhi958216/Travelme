import type { AppEnv } from '../types.js'
import { Buffer } from 'node:buffer'
import { UploadMediaSchema } from '@travelme/shared'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db/index.js'
import { media } from '../db/schema.js'
import { requireAuth } from '../middleware/auth.js'

const MAX_MEDIA_BYTES = 2 * 1024 * 1024 // 2 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATA_URL_REGEX = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/

export const mediaRoutes = new Hono<AppEnv>()

mediaRoutes.post('/', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = UploadMediaSchema.safeParse(body)
  if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || '图片参数错误' }, 400)

  const match = DATA_URL_REGEX.exec(parsed.data.dataUrl.trim())
  if (!match)
    return c.json({ error: '仅支持上传 JPG、PNG 或 WebP 格式图片' }, 400)

  const mimeType = match[1]
  if (!ALLOWED_MIME_TYPES.has(mimeType))
    return c.json({ error: '不支持的图片格式' }, 400)

  const buffer = Buffer.from(match[2], 'base64')
  if (buffer.length === 0)
    return c.json({ error: '图片内容为空' }, 400)
  if (buffer.length > MAX_MEDIA_BYTES)
    return c.json({ error: '裁剪后的图片超过 2MB 限制，请重新选择' }, 413)

  const user = c.get('user')
  const [inserted] = await db
    .insert(media)
    .values({
      ownerId: user.id,
      mimeType,
      data: buffer,
      size: buffer.length,
    })
    .returning({ id: media.id })

  return c.json({
    id: inserted.id,
    url: `/api/media/${inserted.id}`,
  }, 201)
})

mediaRoutes.get('/:id', async (c) => {
  const id = c.req.param('id')
  if (!UUID_REGEX.test(id))
    return c.json({ error: '图片不存在' }, 404)

  const [row] = await db
    .select({
      mimeType: media.mimeType,
      data: media.data,
    })
    .from(media)
    .where(eq(media.id, id))
    .limit(1)

  if (!row)
    return c.json({ error: '图片不存在' }, 404)

  return new Response(new Uint8Array(row.data), {
    status: 200,
    headers: {
      'Content-Type': row.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
