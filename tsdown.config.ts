import { defineConfig } from 'tsdown'

const PLUGIN_ID = 'dsh-prompt-auto-enhancer'

export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    outDir: 'lib',
    format: ['esm'],
    platform: 'node',
    target: 'es2024',
    clean: true,
    dts: false,
    outputOptions: { entryFileNames: 'index.js' },
    // 让 Loader 看到与宿主同一份 schemastery 实例，避免 Config schema 校验实例漂移。
    deps: { neverBundle: ['@deepseek-ai/schemastery', '@deepseek-ai/cordis'] },
  },
  {
    entry: { client: 'src/client/index.ts' },
    outDir: 'lib',
    format: ['cjs'],
    platform: 'neutral',
    target: 'es2022',
    deps: { neverBundle: ['react'] },
    outputOptions: {
      entryFileNames: 'client.js',
      codeSplitting: false,
      banner: `window.__ModuleLoader__.load({ id: "${PLUGIN_ID}", factory: (require) => {`,
      footer: 'return module.exports; } });',
      intro: 'var module = { exports: {} }; var exports = module.exports;',
    },
  },
])
