import type { Point } from './types'

export const PATCHWORKSHOP_ROUTE = '/make/patchworkshop'
export const FRAYS_END_ROUTE = '/make/patchworkshop/frays-end'

/** The town map's art: every house is placed on it. */
export const FRAYS_END_BACKGROUND = '/assets/patchworkshop/frays-end-background.png'
export const FRAYS_END_WIDTH = 1920
export const FRAYS_END_HEIGHT = 1316
// Low enough that the whole map fits across a phone.
export const MIN_TOWN_ZOOM = 0.125
export const MAX_TOWN_ZOOM = 4

/**
 * A house on the Fray's End map. `position` is the house's centre, measured
 * from the map's centre in map pixels, as the old app stored it.
 */
export interface FraysEndSprite {
  id: string
  imageUrl: string
  position: Point
  // Only your own houses can be moved; the others are there to look at.
  mine: boolean
}

/**
 * Everything the Fray's End screens need from wherever the town is kept. The
 * screens only talk to this, so a shared server can replace the browser copy
 * without touching them.
 */
export interface FraysEndAdapter {
  /** Whether a group's access code lets someone add a house. */
  verifyAccessCode(code: string): Promise<boolean>
  /**
   * Adds a house (a PNG of the composition) at the map's centre. The code goes
   * with it so a server can refuse an upload that never passed the check.
   * Rejects when the code is wrong or the house can't be kept.
   */
  uploadSprite(image: Blob, accessCode: string): Promise<FraysEndSprite>
  /** Every house, oldest first. */
  listSprites(): Promise<FraysEndSprite[]>
  /** Moves one of your own houses. */
  moveSprite(id: string, position: Point): Promise<void>
  /** Takes every house off the map. False when the admin code is wrong. */
  clearSprites(adminCode: string): Promise<boolean>
  /**
   * Calls `onChange` with the whole list whenever someone changes the town.
   * Returns the way to stop. A town only this browser sees leaves it out.
   */
  watchSprites?(onChange: (sprites: FraysEndSprite[]) => void): () => void
}

export class FraysEndCodeError extends Error {}
