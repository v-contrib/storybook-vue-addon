// Type-checked by vue-tsc with the Vue language plugin (volar.test.ts)
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { composeStories } from '@storybook/vue3-vite'
import * as card from '../Card.stories.vue'
import * as clash from './Clash.stories.vue'
import * as invalid from './Invalid.stories.vue'
import * as plain from './Plain.stories.vue'
import * as short from './Short.svue'

// Every <Story> is a composable story, under the Vite plugin's export name
const { StaticSlots, ArgsSlots, MultipleRoots, BoundObject, Simple } = composeStories(card)
export const runs: Promise<void>[] = [
  StaticSlots.run(),
  ArgsSlots.run(),
  MultipleRoots.run(),
  BoundObject.run(),
  Simple.run(),
]

// Meta and args are typed from <Meta :component>
export const meta: Meta = card.default
export const title: string | undefined = card.ArgsSlots.args?.title
// @ts-expect-error not a prop of Card
export const unknownArg = card.ArgsSlots.args?.nope
// @ts-expect-error not a story
export const missing = card.Missing

// JS stories files, the .svue extension, and a story named like a binding
export const jsTitle: string | undefined = plain.JsStory.args?.title
// @ts-expect-error not a prop of Card
export const jsUnknownArg = plain.JsStory.args?.nope
export const shortStory = composeStories(short).Short
export const { Primary, _1stTry } = composeStories(clash)
export const clashStory: StoryObj = clash.Primary

// A file that does not parse keeps the component type: no story exports
// @ts-expect-error no story exports
export const invalidStory = invalid.Twice
