import { defineConfig, presetAttributify, presetWind3 } from 'unocss'

export default defineConfig({
  presets: [
    presetWind3(),
    presetAttributify(),
  ],
  theme: {
    colors: {
      canvas: '#F4F5F7',
      surface: '#FFFFFF',
      soft: '#ECEEF2',
      border: '#E5E7EB',
      ink: '#111111',
      muted: '#71717A',
      subtle: '#A1A1AA',
      obsidian: {
        DEFAULT: '#181B20',
        hover: '#272B33',
      },
      skyaccent: {
        DEFAULT: '#5E92E5',
        soft: '#EAF2FE',
      },
    },
    fontFamily: {
      serif: '"Instrument Serif", Georgia, serif',
      sans: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    },
  },
  shortcuts: {
    'd-card': 'bg-surface rounded-[22px] shadow-[0_2px_14px_rgba(17,17,17,0.04)]',
    'd-row': 'bg-surface rounded-[18px] px-4 py-3 shadow-[0_1px_6px_rgba(17,17,17,0.03)]',
    'd-btn-black': 'inline-flex items-center justify-center gap-2 rounded-full bg-[#111111] px-5 py-2.5 text-sm font-semibold text-white border-0 cursor-pointer shadow-[0_8px_22px_-8px_rgba(17,17,17,0.45)] transition-all duration-200 hover:bg-[#27272A] active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed',
    'd-btn-white': 'inline-flex items-center justify-center gap-2 rounded-full bg-surface px-4.5 py-2.5 text-sm font-semibold text-ink border-0 cursor-pointer shadow-[0_2px_10px_rgba(17,17,17,0.06)] transition-all duration-200 hover:bg-soft active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed',
    'd-icon-btn': 'inline-flex items-center justify-center rounded-full bg-surface text-ink border-0 cursor-pointer shadow-[0_2px_10px_rgba(17,17,17,0.06)] transition-all duration-150 hover:bg-soft active:scale-95',
    'd-pill-inactive': 'inline-flex items-center justify-center gap-1.5 rounded-full bg-surface text-muted border-0 cursor-pointer shadow-[0_2px_8px_rgba(17,17,17,0.04)] transition-all duration-150 hover:text-ink',
    'd-pill-active': 'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#111111] text-white border-0 cursor-pointer shadow-[0_4px_14px_rgba(17,17,17,0.2)] transition-all duration-150',
  },
})
