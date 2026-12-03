import { COVER_THEMES } from '../../lib/constants'

export function MascotPlane({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
      <circle cx="60" cy="60" r="52" fill="#EEF7F3" stroke="#D5EAE0" strokeWidth="3" />
      <circle cx="88" cy="34" r="11" fill="#FCE2B6" />
      <path d="M26 78C26 72.5 30.5 68 36 68C37.5 62.5 42.5 58.5 48.5 58.5C55.5 58.5 61 63.8 61.5 70.5C65.5 71 68.5 74.2 68.5 78.2C68.5 82.5 65 86 60.5 86H34C29.6 86 26 82.4 26 78Z" fill="#FFFFFF" stroke="#E5DDD0" strokeWidth="2.5" />
      <path d="M28 54C42 52 50 45 58 38" stroke="#7FB69E" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 6" />
      <g transform="translate(48 26) rotate(12)">
        <path d="M6 22L44 10L26 38L20 26L6 22Z" fill="#7BAFD4" stroke="#2D2A26" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M20 26L44 10L26 29L20 26Z" fill="#A6CDE8" />
        <circle cx="26" cy="21" r="2.2" fill="#FFFFFF" />
      </g>
      <path d="M88 68L90 73L95 75L90 77L88 82L86 77L81 75L86 73L88 68Z" fill="#EE9CA7" />
    </svg>
  )
}

export function TripCoverIllustration({ theme = 'sakura', scope = 'domestic' }: { theme?: string, scope?: 'domestic' | 'international' }) {
  const palette = COVER_THEMES[theme] ?? COVER_THEMES.sakura
  return (
    <svg viewBox="0 0 360 112" fill="none" className="block h-full w-full" preserveAspectRatio="xMidYMid slice">
      <rect width="360" height="112" fill={palette.bg} />
      <circle cx="296" cy="34" r="18" fill={palette.accent2} />
      <circle cx="296" cy="34" r="11" fill="#FFFFFF" fillOpacity="0.65" />
      <path d="M44 40C44 36 47 33 51 33C52.5 28.5 56.5 25.5 61.5 25.5C67 25.5 71.5 29.5 72 34.8C75 35.3 77.5 37.8 77.5 41C77.5 44.3 74.8 47 71.5 47H50C46.7 47 44 43.9 44 40Z" fill="#FFFFFF" fillOpacity="0.9" />
      <path d="M210 30C210 27 212.5 24.5 215.5 24.5C216.8 21 220 18.5 224 18.5C228.5 18.5 232 22 232.5 26C235 26.5 237 28.5 237 31C237 33.8 234.8 36 232 36H215C212.2 36 210 33.3 210 30Z" fill="#FFFFFF" fillOpacity="0.8" />
      <path d="M-10 112C35 72 88 68 148 92C195 110 250 74 370 86V118H-10V112Z" fill={palette.accent2} />
      <path d="M-10 118C55 86 120 96 196 82C265 70 315 84 370 100V120H-10V118Z" fill={palette.accent} fillOpacity="0.45" />
      {scope === 'international'
        ? (
            <g transform="translate(142 36)">
              <path d="M0 16C18 8 38 6 58 14" stroke={palette.accent} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4 5" />
              <path d="M56 12L74 6L64 22L60 15L56 12Z" fill="#FFFFFF" stroke={palette.accent} strokeWidth="2" strokeLinejoin="round" />
            </g>
          )
        : (
            <g transform="translate(244 58)">
              <path d="M8 22H36L32 14H12L8 22Z" fill="#FFFFFF" fillOpacity="0.88" stroke={palette.accent} strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M13 14H31L27 7H17L13 14Z" fill="#FFFFFF" fillOpacity="0.88" stroke={palette.accent} strokeWidth="1.8" strokeLinejoin="round" />
              <line x1="22" y1="2" x2="22" y2="7" stroke={palette.accent} strokeWidth="2" strokeLinecap="round" />
            </g>
          )}
    </svg>
  )
}
