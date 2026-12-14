// @ts-check
import js from '@eslint/js'
import tseslint from 'typescript-eslint'

/**
 * flat config：host 端纯 JS + 客户端 TS/TSX 与测试。
 * 与兄弟仓（session-guard / thinking-levels）同一套 rule 集；生成物与构建目录不扫。
 */
export default tseslint.config(
  {
    ignores: ['node_modules/', 'lib/', 'dist/', 'coverage/', '**/*.d.ts', 'dsh-*.tgz'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: {
        console: 'readonly',
        window: 'readonly',
        document: 'readonly',
        navigator: 'readonly',
        globalThis: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        fetch: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        Buffer: 'readonly',
        queueMicrotask: 'readonly',
        setImmediate: 'readonly',
        AbortController: 'readonly',
        AbortSignal: 'readonly',
        HTMLElement: 'readonly',
        CustomEvent: 'readonly',
        KeyboardEvent: 'readonly',
        MouseEvent: 'readonly',
        requestAnimationFrame: 'readonly',
        localStorage: 'readonly',
      },
    },
    rules: {
      // 只用 TS 版：核心 no-unused-vars 不识别类型签名里的参数，会误报。
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
)
