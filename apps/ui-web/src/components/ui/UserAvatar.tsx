import { resolveMediaUrl } from '@travelme/client-core'
import { useEffect, useState } from 'react'

interface UserAvatarProps {
  name: string
  avatarColor?: string
  avatarUrl?: string
  className?: string
  title?: string
  uppercase?: boolean
}

export function UserAvatar({
  name,
  avatarColor,
  avatarUrl,
  className = 'h-9 w-9 text-xs',
  title,
  uppercase = true,
}: UserAvatarProps) {
  const resolved = resolveMediaUrl(avatarUrl)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [resolved])

  const initialRaw = (name || '旅').trim().slice(0, 1) || '旅'
  const initial = uppercase ? initialRaw.toUpperCase() : initialRaw
  const showImage = Boolean(resolved && !failed)

  return (
    <span
      title={title ?? name}
      style={{ backgroundColor: avatarColor || '#0EA5E9' }}
      className={`inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full text-white font-semibold ${className}`}
    >
      {showImage
        ? (
            <img
              src={resolved}
              alt={name}
              onError={() => setFailed(true)}
              className="h-full w-full object-cover"
            />
          )
        : initial}
    </span>
  )
}
