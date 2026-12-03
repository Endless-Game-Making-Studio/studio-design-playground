import type { OnionSettings } from './types'

export const ONION_FRAMES_MAX = 5
export const ONION_STRENGTH_MIN = 10
export const ONION_STRENGTH_MAX = 80

// One ghost each way at 30%: the fixed onion skin the editor had before it
// became adjustable, so an untouched project looks the same.
export const DEFAULT_ONION_SETTINGS: OnionSettings = { previous: 1, next: 1, strength: 30 }

const isWhole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

/**
 * The project's onion settings, or the defaults field by field. The value
 * comes from storage or a project file, so anything out of range falls back
 * rather than reaching the board.
 */
export function cleanOnionSettings(saved: unknown): OnionSettings {
  const entry = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<keyof OnionSettings, unknown>>
  return {
    previous: isWhole(entry.previous, 0, ONION_FRAMES_MAX) ? entry.previous : DEFAULT_ONION_SETTINGS.previous,
    next: isWhole(entry.next, 0, ONION_FRAMES_MAX) ? entry.next : DEFAULT_ONION_SETTINGS.next,
    strength: isWhole(entry.strength, ONION_STRENGTH_MIN, ONION_STRENGTH_MAX) ? entry.strength : DEFAULT_ONION_SETTINGS.strength
  }
}

export function isDefaultOnionSettings({ previous, next, strength }: OnionSettings) {
  return previous === DEFAULT_ONION_SETTINGS.previous
    && next === DEFAULT_ONION_SETTINGS.next
    && strength === DEFAULT_ONION_SETTINGS.strength
}

/**
 * The opacity of each ghost on one side, nearest first: the nearest takes the
 * full strength and each step further loses an even share, so three ghosts at
 * 50% draw at 50, 33 and 17%.
 */
export function ghostOpacities(count: number, strength: number): number[] {
  return Array.from({ length: count }, (_, step) => (strength / 100) * (count - step) / count)
}
