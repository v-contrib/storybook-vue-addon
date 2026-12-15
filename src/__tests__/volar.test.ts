import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { build } from 'tsup'
import { describe, expect, it } from 'vitest'
import { csfExports } from '../csf-types'
import volar from '../volar'

const root = resolve(__dirname, '../..')
const fixtures = resolve(__dirname, 'fixtures')
const cache = join(root, 'node_modules/.cache/vue-csf-volar')

describe('csfExports', () => {
  const source = `<script setup lang="ts">
import Card from './Card.vue'
const Primary = {}
</script>
<template>
  <Meta :component="Card" />
  <Story name="Primary" />
  <Story name="With Icon" />
</template>`

  it('types the default export from the meta component, and each story', () => {
    expect(csfExports(source, false)).toBe(`const __vueCsfComponent = (Card);
declare const __vueCsfMeta: import('@storybook/vue3-vite').Meta<typeof __vueCsfComponent>;
declare const __vueCsfStory_Primary: import('@storybook/vue3-vite').StoryObj<typeof __vueCsfMeta>;
declare const __vueCsfStory_WithIcon: import('@storybook/vue3-vite').StoryObj<typeof __vueCsfMeta>;
export default __vueCsfMeta;
export { __vueCsfStory_Primary as Primary, __vueCsfStory_WithIcon as WithIcon };
`)
  })

  it('uses JSDoc types for JS', () => {
    const code = csfExports(source, true)!
    expect(code).not.toContain('declare')
    expect(code).toContain(`/** @type {import('@storybook/vue3-vite').Meta<typeof __vueCsfComponent>} */\nconst __vueCsfMeta = /** @type {any} */ ({});`)
  })

  it('is undefined for a file that does not parse', () => {
    expect(csfExports('<template><Meta /><Story name="A" /><Story name="A" /></template>', false)).toBeUndefined()
  })
})

describe('language plugin', () => {
  const sfc = { content: '<template><Meta /><Story name="One" /></template>' }
  const resolveCode = (fileName: string, id: string, content: string[]): string[] => {
    const code = {
      id,
      content: [...content],
    }
    volar().resolveEmbeddedCode(fileName, sfc, code)
    return code.content
  }
  const generated = ['const __VLS_export = {};\n', 'export default {} as typeof __VLS_export;\n']

  it('replaces the default export of story files', () => {
    const [head, exports] = resolveCode('/src/A.stories.vue', 'script_ts', generated)
    expect(head).toBe(generated[0])
    expect(exports).toContain('export { __vueCsfStory_One as One };')
  })

  it('leaves other files and embedded codes alone', () => {
    expect(resolveCode('/src/A.vue', 'script_ts', generated)).toEqual(generated)
    expect(resolveCode('/src/A.stories.vue', 'style_0', generated)).toEqual(generated)
  })

  it('declares a plugin version that language-core 2.x and 3.x accept', () => {
    expect(volar().version).toBe(2.1)
  })
})

const vueTsc = createRequire(import.meta.url).resolve('vue-tsc/bin/vue-tsc.js')

/** vue-tsc's report on `file` (empty when it type-checks) */
async function typeCheck(file: string, plugins: string[]): Promise<string> {
  const tsconfig = join(cache, `tsconfig.${plugins.length ? 'plugin' : 'plain'}.json`)
  await mkdir(dirname(tsconfig), { recursive: true })
  await writeFile(tsconfig, JSON.stringify({
    compilerOptions: {
      target: 'ESNext',
      module: 'ESNext',
      moduleResolution: 'bundler',
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      allowJs: true,
      checkJs: true,
      noUnusedLocals: true,
      types: [],
    },
    vueCompilerOptions: {
      extensions: ['.vue', '.svue'],
      plugins,
    },
    files: [file],
  }))
  return promisify(execFile)(process.execPath, [vueTsc, '-p', tsconfig]).then(
    () => '',
    (error: { stdout: string }) => error.stdout,
  )
}

describe('vue-tsc', () => {
  it('types story file imports as CSF modules with the plugin', async () => {
    // Built like the published plugin: @vue/language-core require()s it
    await build({
      entry: {
        volar: resolve(root, 'src/volar.ts'),
      },
      format: ['cjs'],
      outDir: cache,
      external: ['vue', 'vue/compiler-sfc'],
      silent: true,
    })
    const plugin = join(cache, 'volar.cjs')
    expect(typeof createRequire(import.meta.url)(plugin)).toBe('function')
    expect(await typeCheck(join(fixtures, 'types/consumer.ts'), [plugin])).toBe('')
  }, 120_000)

  it('types them loosely with StoriesModule, without the plugin', async () => {
    expect(await typeCheck(join(fixtures, 'types/loose.ts'), [])).toBe('')
  }, 120_000)
})
