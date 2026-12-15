/**
 * Vue language plugin (vue-tsc, Vue - Official): types a `.stories.vue` import
 * (or `.svue`) as the CSF module the Vite plugin compiles it to. The default export becomes
 * `Meta<typeof component>`, and each `<Story>` a `StoryObj` export.
 *
 * tsconfig.json: `"vueCompilerOptions": { "plugins": ["@v-contrib/storybook-vue-addon/volar"] }`
 */
import { csfExports } from './csf-types'
import { STORY_FILE_PATTERN } from './story-file'

/** The parts of @vue/language-core's plugin API used here, stable from 2.x to 3.x */
type Segment = string | [string, string | undefined, number, unknown]

interface EmbeddedCode {
  id: string
  content: Segment[]
}

interface LanguagePlugin {
  version: 2.1
  name: string
  resolveEmbeddedCode: (fileName: string, sfc: { content: string }, code: EmbeddedCode) => void
}

const SCRIPT = /^script_(?:ts|tsx|js|jsx)$/

function plugin(): LanguagePlugin {
  return {
    version: 2.1,
    name: '@v-contrib/storybook-vue-addon',
    resolveEmbeddedCode(fileName, sfc, code) {
      if (!SCRIPT.test(code.id) || !STORY_FILE_PATTERN.test(fileName))
        return
      // vue-tsx writes the component's default export as one segment
      const index = code.content.findIndex(segment => typeof segment === 'string' && segment.startsWith('export default '))
      if (index < 0)
        return
      const exports = csfExports(sfc.content, code.id.startsWith('script_j'))
      if (exports)
        code.content.splice(index, 1, exports)
    },
  }
}

export default plugin
