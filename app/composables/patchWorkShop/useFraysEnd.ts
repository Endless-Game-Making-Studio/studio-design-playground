import type { InjectionKey } from 'vue'
import type { FraysEndAdapter } from './fraysEnd'
import { createLocalFraysEnd } from './fraysEndLocal'

const FRAYS_END_KEY: InjectionKey<FraysEndAdapter> = Symbol('frays-end')

let browserTown: FraysEndAdapter | null = null

/** Hands the screens below a different town, e.g. an in-memory one in a story. */
export function provideFraysEnd(adapter: FraysEndAdapter) {
  provide(FRAYS_END_KEY, adapter)
}

/**
 * The town the Fray's End screens talk to. This is the one line to change
 * when the shared server arrives: today it is the copy kept in this browser.
 * Call it in setup; the adapter itself is only used on the client.
 */
export function useFraysEnd(): FraysEndAdapter {
  const provided = inject(FRAYS_END_KEY, null)
  if (provided) return provided
  browserTown ??= createLocalFraysEnd()
  return browserTown
}
