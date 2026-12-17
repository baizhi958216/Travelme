import { useId } from 'react'

interface BrandLogoProps {
  className?: string
}

export function BrandLogo({ className = 'h-9 w-9' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '')

  return (
    <svg
      viewBox="0 0 256 256"
      className={`shrink-0 ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`${uid}-clip`}>
          <rect width="256" height="256" rx="58" ry="58" />
        </clipPath>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="48%" stopColor="#EBF6FF" />
          <stop offset="100%" stopColor="#CFEBFD" />
        </linearGradient>
        <linearGradient id={`${uid}-mtnA`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id={`${uid}-mtnB`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.72" />
        </linearGradient>
        <radialGradient id={`${uid}-sun`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F97316" />
        </radialGradient>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-pin`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="52%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-25%" y="-20%" width="150%" height="160%">
          <feDropShadow dx="0" dy="14" stdDeviation="11" floodColor="#0284C7" floodOpacity="0.34" />
        </filter>
      </defs>

      <g clipPath={`url(#${uid}-clip)`}>
        <rect width="256" height="256" fill={`url(#${uid}-bg)`} />
        <circle cx="178" cy="82" r="60" fill={`url(#${uid}-glow)`} />
        <circle cx="178" cy="82" r="33" fill={`url(#${uid}-sun)`} />
        <path d="M-10 182 Q62 126 132 162 T268 148 L268 264 L-10 264 Z" fill={`url(#${uid}-mtnA)`} />
        <path d="M-10 212 Q84 164 166 198 T270 186 L270 264 L-10 264 Z" fill={`url(#${uid}-mtnB)`} />
        <path d="M26 222 C66 200 90 218 122 198" stroke="#FFFFFF" strokeWidth="5.5" strokeDasharray="8 9" strokeLinecap="round" fill="none" opacity="0.95" />
        <circle cx="26" cy="222" r="6.5" fill="#FFFFFF" />
        <circle cx="26" cy="222" r="3" fill="#0EA5E9" />
        <g filter={`url(#${uid}-sh)`}>
          <path
            d="M124 48 C88 48 60 76 60 112 C60 154 108 190 120 199 C122.4 200.8 125.6 200.8 128 199 C140 190 188 154 188 112 C188 76 160 48 124 48 Z"
            fill={`url(#${uid}-pin)`}
            stroke="#FFFFFF"
            strokeOpacity="0.58"
            strokeWidth="2.5"
          />
          <path d="M84 92 C92 70 114 60 136 64" stroke="#FFFFFF" strokeOpacity="0.48" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M96 113 L150 91 C153 90 156 93 154.5 96 L134 138 C132.5 141 128 141 126.5 137.5 L120 122 L100 118.5 C96 118 93.5 114 96 113 Z" fill="#FFFFFF" />
          <path d="M120 122 L152 93 L127 127 Z" fill="#BAE6FD" />
        </g>
      </g>
    </svg>
  )
}
