import { defineConfig } from 'tsup'

const external = [
  'vue',
  'vue-router',
  'vite',
  'storybook',
  /^storybook\//,
  'vue/compiler-sfc',
]

export default defineConfig([
  {
    entry: {
      'index': 'src/index.ts',
      'preset': 'src/preset.ts',
      'vite-plugin': 'src/vite-plugin.ts',
      // Storybook 11 loads it in its docgen worker thread (see preset.ts)
      'docgen-worker': 'src/docgen-worker.ts',
      // Router helper; the only entry that imports vue-router
      'router': 'src/router.ts',
    },
    format: ['esm'],
    dts: true,
    clean: true,
    external,
    treeshake: true,
  },
  {
  // Vue language plugin: @vue/language-core loads plugins with require()
    entry: { volar: 'src/volar.ts' },
    format: ['cjs'],
    external,
    treeshake: true,
  },
])
