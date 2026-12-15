// Type-checked by vue-tsc without the Vue language plugin (volar.test.ts)
import type { StoriesModule } from '../../../types'
import type Card from '../Card.vue'
import { composeStories } from '@storybook/vue3-vite'
import * as card from '../Card.stories.vue'

// Any name is a story: typos are not caught
const { ArgsSlots, Typo } = composeStories(card as StoriesModule<typeof Card>)
export const runs: Promise<void>[] = [
  ArgsSlots.run(),
  Typo.run(),
]

// Args are typed from the component
export const title: string | undefined = ArgsSlots.args.title
// @ts-expect-error not a prop of Card
export const unknownArg = ArgsSlots.args.nope

// Without a component
export const loose: Promise<void> = composeStories(card as StoriesModule).Simple.run()
