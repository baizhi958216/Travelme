import { defineConfig, presetAttributify, presetWind3 } from 'unocss'

export default defineConfig({
  presets: [
    presetWind3(),
    presetAttributify(),
  ],
  theme: {
    colors: {
      canvas: '#F5F6F8',
      surface: '#FFFFFF',
      soft: '#EFF1F5',
      border: '#E8EBF0',
      ink: '#141518',
      muted: '#666B75',
      subtle: '#949AA6',
      obsidian: {
        DEFAULT: '#141518',
        hover: '#26282E',
      },
      skyaccent: {
        DEFAULT: '#0EA5E9',
        soft: '#EBF7FE',
      },
    },
    fontFamily: {
      sans: '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif',
      display: '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif',
    },
  },
  shortcuts: {
    'd-card': 'bg-surface rounded-[24px] border border-solid border-black/[0.045] shadow-[0_2px_10px_-4px_rgba(20,21,24,0.05),0_12px_30px_-14px_rgba(20,21,24,0.07)]',
    'd-row': 'bg-surface rounded-[18px] border border-solid border-black/[0.045] shadow-[0_2px_12px_-6px_rgba(20,21,24,0.06)] px-4 py-3',
    'd-btn-black': 'inline-flex items-center justify-center gap-1.5 rounded-full bg-obsidian px-5 py-2.5 text-sm font-semibold text-white border border-solid border-obsidian shadow-[0_4px_14px_-4px_rgba(20,21,24,0.22)] cursor-pointer transition-all duration-200 hover:bg-obsidian-hover hover:shadow-[0_6px_18px_-4px_rgba(20,21,24,0.28)] active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed',
    'd-btn-white': 'inline-flex items-center justify-center gap-1.5 rounded-full bg-surface px-4 py-2.5 text-sm font-medium text-ink border border-solid border-black/[0.08] shadow-[0_2px_8px_-4px_rgba(20,21,24,0.06)] cursor-pointer transition-all duration-200 hover:bg-soft/70 active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed',
    'd-icon-btn': 'inline-flex items-center justify-center rounded-full bg-surface text-ink border border-solid border-black/[0.06] shadow-[0_2px_8px_-4px_rgba(20,21,24,0.07)] cursor-pointer transition-all duration-200 hover:bg-soft/80 active:scale-94',
    'd-glass-btn': 'inline-flex items-center justify-center gap-1.5 rounded-full bg-white/22 backdrop-blur-md text-white border border-solid border-white/35 cursor-pointer transition-all duration-200 hover:bg-white/32 active:scale-95',
    'd-pill-inactive': 'inline-flex items-center justify-center gap-1.5 rounded-full bg-surface text-muted border border-solid border-black/[0.06] shadow-[0_1px_6px_-2px_rgba(20,21,24,0.05)] cursor-pointer transition-all duration-200 hover:text-ink hover:border-black/[0.14] active:scale-96',
    'd-pill-active': 'inline-flex items-center justify-center gap-1.5 rounded-full bg-obsidian text-white border border-solid border-obsidian shadow-[0_4px_14px_-4px_rgba(20,21,24,0.22)] cursor-pointer transition-all duration-200 active:scale-96',
  },
})
