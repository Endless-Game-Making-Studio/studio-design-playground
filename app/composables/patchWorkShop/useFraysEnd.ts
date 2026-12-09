import type { InjectionKey } from 'vue'
import type { FraysEndAdapter } from './fraysEnd'
import { createLocalFraysEnd } from './fraysEndLocal'
import { createSupabaseFraysEnd } from './fraysEndSupabase'

const FRAYS_END_KEY: InjectionKey<FraysEndAdapter> = Symbol('frays-end')

let browserTown: FraysEndAdapter | null = null

/** Hands the screens below a different town, e.g. an in-memory one in a story. */
export function provideFraysEnd(adapter: FraysEndAdapter) {
  provide(FRAYS_END_KEY, adapter)
}

/**
 * The town the Fray's End screens talk to: the shared one on the old app's
 * backend when its URL and key are configured (nuxt.config.ts), otherwise a
 * copy kept in this browser, so builds and tests without them still work.
 * Call it in setup; the adapter itself is only used on the client.
 */
export function useFraysEnd(): FraysEndAdapter {
  const provided = inject(FRAYS_END_KEY, null)
  if (provided) return provided
  if (!browserTown) {
    const { fraysEndUrl, fraysEndKey } = useRuntimeConfig().public
    browserTown = fraysEndUrl && fraysEndKey
      ? createSupabaseFraysEnd({ url: fraysEndUrl, key: fraysEndKey })
      : createLocalFraysEnd()
  }
  return browserTown
}
