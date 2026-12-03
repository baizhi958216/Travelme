import { defineConfig, presetAttributify, presetWind3 } from 'unocss'

export default defineConfig({
  presets: [
    presetWind3(),
    presetAttributify(),
  ],
  theme: {
    colors: {
      canvas: '#FAF8F5',
      surface: '#FFFFFF',
      cream: '#F4EFE7',
      border: '#EAE3D8',
      ink: '#2D2A26',
      muted: '#7B746A',
      sage: {
        DEFAULT: '#7FB69E',
        soft: '#EEF7F3',
        dark: '#4F876F',
      },
      sky: {
        DEFAULT: '#7BAFD4',
        soft: '#EEF5FA',
        dark: '#4B7FA6',
      },
      apricot: {
        DEFAULT: '#F2A679',
        soft: '#FEF4ED',
        dark: '#C97748',
      },
      sakura: {
        DEFAULT: '#EE9CA7',
        soft: '#FDF1F3',
        dark: '#C76977',
      },
      lavender: {
        DEFAULT: '#B39CD0',
        soft: '#F5F1FA',
        dark: '#7D63A3',
      },
    },
    borderRadius: {
      card: '22px',
      pill: '9999px',
    },
  },
  shortcuts: {
    'card-soft': 'bg-surface border-[1.5px] border-border rounded-[22px] shadow-[0_6px_24px_rgba(92,82,68,0.06)]',
    'btn-primary': 'inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-sage text-white font-semibold text-sm shadow-[0_4px_12px_rgba(127,182,158,0.35)] hover:bg-sage-dark active:scale-97 transition cursor-pointer border-0',
    'btn-secondary': 'inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-cream text-ink font-medium text-sm border-[1.5px] border-border hover:bg-[#ECE5DA] active:scale-97 transition cursor-pointer',
    'input-soft': 'w-full px-3.5 py-2.5 rounded-2xl bg-[#FCFBF9] border-[1.5px] border-border text-ink text-sm outline-none focus:border-sage focus:bg-white transition box-border',
  },
})
