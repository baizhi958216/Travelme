import type { TripDetailDTO, UserPublic } from '@travelme/shared'
import type { GeneratedSharePoster } from '../../lib/sharePoster'
import { getShareUrl } from '@travelme/client-core'
import { Check, Copy, Download, Link2, Loader2, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { generateTripSharePoster } from '../../lib/sharePoster'
import { SheetModal } from '../ui/SheetModal'

interface ShareTripModalProps {
  trip: TripDetailDTO
  user: UserPublic
  coverPhotoUrl?: string
  onClose: () => void
  onCopy: (text: string, label: string) => void
  copiedText: string
}

export function ShareTripModal({
  trip,
  user,
  coverPhotoUrl,
  onClose,
  onCopy,
  copiedText,
}: ShareTripModalProps) {
  const [poster, setPoster] = useState<GeneratedSharePoster | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [sharing, setSharing] = useState(false)

  const shareUrl = getShareUrl(trip.inviteCode)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    generateTripSharePoster({ trip, currentUser: user, coverPhotoUrl })
      .then((res) => {
        if (active)
          setPoster(res)
      })
      .catch((err) => {
        console.error(err)
        if (active)
          setError('生成分享海报失败，请稍后重试')
      })
      .finally(() => {
        if (active)
          setLoading(false)
      })
    return () => {
      active = false
    }
  }, [trip, user, coverPhotoUrl])

  function canShareFile(): boolean {
    if (!poster?.blob || typeof navigator === 'undefined' || typeof navigator.canShare !== 'function')
      return false
    try {
      const file = new File([poster.blob], poster.fileName, { type: 'image/png' })
      return navigator.canShare({ files: [file] })
    }
    catch {
      return false
    }
  }

  function handleDownload() {
    if (!poster)
      return
    const url = poster.blob ? URL.createObjectURL(poster.blob) : poster.dataUrl
    const a = document.createElement('a')
    a.href = url
    a.download = poster.fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    if (poster.blob)
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2200)
  }

  async function handleNativeShare() {
    if (!poster?.blob)
      return
    setSharing(true)
    try {
      const file = new File([poster.blob], poster.fileName, { type: 'image/png' })
      await navigator.share({
        title: `邀请你加入「${trip.title}」`,
        text: `一起来规划 ${trip.destination} 行程！打开链接或输入邀请码 ${trip.inviteCode} 加入：${shareUrl}`,
        files: [file],
      })
    }
    catch {
      // User cancelled share sheet
    }
    finally {
      setSharing(false)
    }
  }

  const supportsFileShare = canShareFile()

  return (
    <SheetModal
      title="分享行程邀请"
      subtitle="扫码查看行程预览，也可直接输入邀请码加入"
      onClose={onClose}
      maxWidth={440}
      footer={(
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            {supportsFileShare && (
              <button
                type="button"
                disabled={!poster || sharing}
                onClick={handleNativeShare}
                className="h-10.5 d-btn-white flex-1 px-4 text-xs font-semibold"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{sharing ? '打开分享...' : '分享图片'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={!poster}
              onClick={handleDownload}
              className="h-10.5 d-btn-black flex-1 px-5 text-xs font-semibold"
            >
              {saved ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
              <span>{saved ? '已保存海报' : '保存海报图片'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onCopy(shareUrl, '邀请链接')}
              className="h-9.5 d-btn-white px-3 text-xs"
            >
              {copiedText === '邀请链接' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Link2 className="h-3.5 w-3.5" />}
              <span>{copiedText === '邀请链接' ? '已复制链接' : '复制邀请链接'}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopy(trip.inviteCode, '邀请码')}
              className="h-9.5 d-btn-white px-3 text-xs"
            >
              {copiedText === '邀请码' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="tracking-wider font-mono">
                {copiedText === '邀请码' ? '已复制' : trip.inviteCode}
              </span>
            </button>
          </div>
        </div>
      )}
    >
      <div className="flex flex-col items-center gap-3">
        {loading
          ? (
              <div className="aspect-[3/4.6] w-full flex flex-col items-center justify-center gap-2.5 rounded-[22px] bg-canvas text-muted">
                <Loader2 className="h-6 w-6 animate-spin text-ink" />
                <span className="text-xs font-medium">正在生成带二维码的邀请海报...</span>
              </div>
            )
          : error
            ? (
                <div className="w-full rounded-[20px] bg-[#FEF2F2] px-4 py-6 text-center text-xs text-[#DC2626] font-medium">
                  {error}
                </div>
              )
            : poster
              ? (
                  <>
                    <div className="w-full overflow-hidden border border-black/[0.06] rounded-[22px] bg-canvas shadow-[0_12px_32px_-16px_rgba(20,21,24,0.22)]">
                      <img
                        src={poster.dataUrl}
                        alt={`${trip.title} 邀请海报`}
                        className="block h-auto w-full select-none"
                      />
                    </div>
                    <p className="m-0 text-center text-[11px] text-subtle">
                      手机端也可长按海报图片直接保存或发送给好友
                    </p>
                  </>
                )
              : null}
      </div>
    </SheetModal>
  )
}
