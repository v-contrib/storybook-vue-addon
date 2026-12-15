import { toValidIdentifier } from './identifier'
import { parseStoriesVue } from './parse'

const TYPES = `import('@storybook/vue3-vite')`

/**
 * Types of the CSF module a stories file compiles to, as TS (or JS with
 * JSDoc): replaces the default export of the file's virtual script in the
 * Vue language plugin (see volar.ts). Undefined when the file does not parse.
 */
export function csfExports(source: string, js: boolean): string | undefined {
  let parsed
  try {
    parsed = parseStoriesVue(source)
  }
  catch {
    // Mid-edit or invalid: the Vite plugin reports it, the file keeps its component type
    return
  }
  const declare = (name: string, type: string): string => js
    ? `/** @type {${type}} */\nconst ${name} = /** @type {any} */ ({});\n`
    : `declare const ${name}: ${type};\n`
  let code = ''
  let meta = `${TYPES}.Meta`
  if (parsed.meta.componentRef) {
    code += `const __vueCsfComponent = (${parsed.meta.componentRef});\n`
    meta += '<typeof __vueCsfComponent>'
  }
  code += declare('__vueCsfMeta', meta)
  // Locals, exported by alias: a story may share its name with a script setup binding
  const names = parsed.stories.map(story => toValidIdentifier(story.name))
  for (const name of names)
    code += declare(`__vueCsfStory_${name}`, `${TYPES}.StoryObj<typeof __vueCsfMeta>`)
  code += 'export default __vueCsfMeta;\n'
  if (names.length)
    code += `export { ${names.map(name => `__vueCsfStory_${name} as ${name}`).join(', ')} };\n`
  return code
}
