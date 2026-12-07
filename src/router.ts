/**
 * Router helper for stories: `@v-contrib/storybook-vue-addon/router`.
 *
 * `withRouter()` is a Storybook decorator that gives each story its own
 * vue-router instance with memory history. In a .stories.vue file the
 * `router` prop on `<Meta>` and `<Story>` compiles to it.
 *
 * Works with vue-router 4 and 5 (an optional peer dependency of the addon).
 */
import type { App, Component, Ref } from 'vue'
import type {
  NavigationGuardWithThis,
  RouteLocationNormalizedLoaded,
  RouteLocationRaw,
  Router,
  RouteRecordRaw,
  RouterOptions,
} from 'vue-router'
import { action } from 'storybook/actions'
import { computed, defineComponent, getCurrentInstance, h, provide, reactive, resolveComponent, shallowRef, watch } from 'vue'
import {
  createMemoryHistory,
  createRouter,
  routeLocationKey,
  routerKey,
  RouterLink,
  RouterView,
  routerViewLocationKey,
  START_LOCATION,
} from 'vue-router'

export interface RouterStoryOptions {
  /**
   * Routes of the story's router. Default: one catch-all route that renders
   * nothing, so any `<router-link>` works without setting up routes.
   */
  routes?: RouteRecordRaw[]
  /**
   * Where the story starts. Default `'/'`. A function gets the story's args,
   * so the route can follow Controls (it navigates when the result changes).
   */
  initialRoute?: RouteLocationRaw | ((args: Record<string, any>) => RouteLocationRaw)
  /** Global navigation guard of the story's router */
  beforeEach?: NavigationGuardWithThis<undefined>
  /** More options for `createRouter`, e.g. `linkActiveClass`. Default history: memory history */
  routerOptions?: Partial<RouterOptions>
  /** Log navigations to the Actions panel (`router:navigate`). Default: true */
  logNavigation?: boolean
}

/** What the `router` prop accepts: options, or `true` for the defaults */
export type RouterStoryOption = RouterStoryOptions | boolean | undefined | null

const Empty: Component = {
  name: 'VueCsfEmptyRoute',
  render: () => null,
}
const DEFAULT_ROUTES: RouteRecordRaw[] = [
  { path: '/:pathMatch(.*)*', component: Empty },
]

/** Merges option sets left to right; `true`, `false`, `null` and `undefined` add nothing */
export function mergeRouterOptions(...optionSets: RouterStoryOption[]): RouterStoryOptions {
  const merged: RouterStoryOptions = {}
  for (const options of optionSets) {
    if (options && typeof options === 'object')
      Object.assign(merged, options)
  }
  return merged
}

/** Provides a router to a component subtree, as `app.use(router)` does for an app */
function provideRouter(router: Router): void {
  const route = {} as Record<string, Ref<unknown>>
  for (const key of Object.keys(START_LOCATION) as Array<keyof RouteLocationNormalizedLoaded>)
    route[key] = computed(() => router.currentRoute.value[key])
  provide(routerKey, router)
  provide(routeLocationKey, reactive(route) as unknown as RouteLocationNormalizedLoaded)
  provide(routerViewLocationKey, router.currentRoute)
}

function hasRouter(app: App): boolean {
  return !!app.config.globalProperties.$router
}

/** What a story's decorators and loaders get from Storybook's story context */
export interface RouterStoryContext {
  args?: Record<string, any>
  loaded?: Record<string, unknown>
}

/** Story's own router, with its history and the location it starts at */
interface StoryRouter {
  router: Router
  start: string
  /** The initial navigation; null until it starts */
  navigation: Promise<unknown> | null
}

/** What `withRouter()` returns: a decorator, with a loader that navigates before the story renders */
export type RouterDecorator = ((story: unknown, context?: RouterStoryContext) => Component) & {
  loader: (context?: RouterStoryContext) => Promise<Record<string, unknown>>
}

let routerIds = 0

function createStoryRouter(options: RouterStoryOptions, context: RouterStoryContext): StoryRouter {
  const target = (): RouteLocationRaw => {
    const initial = options.initialRoute ?? '/'
    return typeof initial === 'function'
      ? initial(context.args ?? {})
      : initial
  }
  const history = options.routerOptions?.history ?? createMemoryHistory()
  const router = createRouter({
    ...options.routerOptions,
    history,
    routes: options.routes ?? options.routerOptions?.routes ?? DEFAULT_ROUTES,
  })
  if (options.beforeEach)
    router.beforeEach(options.beforeEach)
  if (options.logNavigation !== false) {
    const log = action('router:navigate')
    router.afterEach((to, from, failure) => {
      // Not the story's initial navigation, and not a blocked one
      if (from !== START_LOCATION && !failure)
        log({ to: to.fullPath, from: from.fullPath })
    })
  }
  // Start at the initial route. The history starts there too, so the
  // navigation app.use() itself starts (in a browser) goes to the same place.
  const start = router.resolve(target()).fullPath
  history.replace(start)
  return { router, start, navigation: null }
}

function startNavigation(storyRouter: StoryRouter): Promise<unknown> {
  storyRouter.navigation ??= storyRouter.router.replace(storyRouter.start)
  return storyRouter.navigation
}

/**
 * Storybook decorator that renders the story inside its own router.
 *
 * Each render (story switch, remount, every Docs canvas) creates a new router
 * with memory history, so routes, guards and history never leak between
 * stories and the preview URL does not change. When the story's Vue app has
 * no router yet, the router is installed on it (`app.use`), so `$route` and
 * `$router` work in the Options API too. Otherwise, e.g. when preview.ts
 * installs an app router, the story's router is provided to its subtree only.
 *
 * The story renders once the initial navigation has finished, like an app
 * that mounts after `router.isReady()`, so components see the resolved route
 * on their first render. Add the decorator's `loader` to the story's loaders
 * (the `router` prop does) to navigate before Storybook renders the story:
 * play functions then find it on the canvas.
 *
 * Several option sets are merged left to right (meta options, then story options).
 */
export function withRouter(...optionSets: RouterStoryOption[]): RouterDecorator {
  const options = mergeRouterOptions(...optionSets)
  const key = `__vueCsfRouter${++routerIds}`

  const decorator = (_story: unknown, context: RouterStoryContext = {}): Component => defineComponent({
    name: 'VueCsfRouter',
    setup() {
      const loaded = context.loaded?.[key] as StoryRouter | undefined
      const storyRouter = loaded ?? createStoryRouter(options, context)
      const { router } = storyRouter
      const app = getCurrentInstance()!.appContext.app
      if (hasRouter(app))
        provideRouter(router)
      else
        app.use(router)
      // In case app.use did not register them (e.g. a second router on the app)
      app.component('RouterLink') ?? app.component('RouterLink', RouterLink)
      app.component('RouterView') ?? app.component('RouterView', RouterView)

      // Without the loader the navigation starts here. The story renders when
      // it has finished, also when it failed or a guard redirected or aborted it.
      const ready = shallowRef(!!loaded)
      if (!loaded) {
        const show = (): void => {
          ready.value = true
        }
        startNavigation(storyRouter).then(show, (error: unknown) => {
          show()
          throw error
        })
      }

      // A route that depends on args follows Controls
      if (typeof options.initialRoute === 'function') {
        const initialRoute = options.initialRoute
        watch(() => router.resolve(initialRoute(context.args ?? {})).fullPath, (path) => {
          if (path !== router.currentRoute.value.fullPath)
            router.replace(path)
        })
      }

      // Storybook's Vue renderer registers the decorated story as `story`
      return () => ready.value
        ? h(resolveComponent('story') as Component)
        : null
    },
  })

  /** Storybook loader: creates the story's router and finishes its initial navigation before the story renders */
  const loader = async (context: RouterStoryContext = {}): Promise<Record<string, unknown>> => {
    const storyRouter = createStoryRouter(options, context)
    await startNavigation(storyRouter)
    return { [key]: storyRouter }
  }

  return Object.assign(decorator, { loader })
}
