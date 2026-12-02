import antfu from '@antfu/eslint-config'

export default antfu({
  react: true,
  unocss: true,
  typescript: true,
  ignores: [
    '**/dist/**',
    '**/target/**',
    '**/gen/**',
    'apps/client/src-tauri/**',
    '**/*.md',
  ],
  rules: {
    'no-console': 'off',
    'node/prefer-global/process': 'off',
    'react-hooks-extra/no-direct-set-state-in-use-effect': 'off',
  },
})
