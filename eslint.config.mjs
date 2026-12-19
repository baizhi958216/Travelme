import antfu from '@antfu/eslint-config'

export default antfu({
  react: true,
  typescript: true,
  ignores: [
    '**/dist/**',
    '**/target/**',
    '**/gen/**',
    'apps/mobile-shell/**',
    'apps/ui-ios/src/components/liquid-glass/**',
    '**/*.md',
  ],
  rules: {
    'no-console': 'off',
    'node/prefer-global/process': 'off',
    'react-hooks-extra/no-direct-set-state-in-use-effect': 'off',
  },
})
