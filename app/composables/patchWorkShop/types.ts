// Canvas coordinates in logical pixels. Which origin they count from depends
// on where they come from — a layer's position is measured from canvas-center,
// a hit test from the top-left corner — so each field says which it means.
export interface Point {
  x: number
  y: number
}

export interface Layer {
  id: string
  // What a saved project keeps: the image is looked up from it on load, so a
  // file doesn't depend on where the art is served from.
  assetId: string
  name: string
  imageUrl: string
  visible: boolean
  opacity: number
  locked: boolean
  // Offset from canvas-center, not from the top-left corner — every later
  // ticket (rendering, hit-testing, dragging, nudge) reads position against
  // that same origin, so this has to stay the convention everywhere.
  position: Point
}

export interface LibraryAsset {
  id: string
  name: string
  category: string
  subcategory?: string
  imageUrl: string
}

// A subcategory nav node: either a leaf name, or a named group with its own
// nested children — `Decorations > Clothes > Socks > Left/Right` is three
// levels deep, which is why this recurses rather than staying two-level.
export interface SubcategoryItem {
  name: string
  children?: (string | SubcategoryItem)[]
}

export interface CategoryGroup {
  name: string
  subcategories: (string | SubcategoryItem)[]
}

export const CANVAS_SIZE = 256
export const MIN_ZOOM = 0.5
export const MAX_ZOOM = 4
export const ZOOM_PRESETS = [0.5, 1, 1.5, 2, 3, 4]
// 100% is one screen pixel per art pixel, the size the 1× PNG has. A board
// opens at twice that, as wide as Pixel Stitch's artboard.
export const DEFAULT_ZOOM = 2
export const MAX_HISTORY_STEPS = 50

/**
 * A layer as a project stores it (`.tpw` version 1). The same as the editor's
 * `Layer` without `imageUrl`.
 */
export interface StoredLayer {
  id: string
  assetId: string
  name: string
  visible: boolean
  opacity: number
  locked: boolean
  position: Point
}

/**
 * A saved composition: what `localStorage` holds under
 * `patchworkshop-project:<id>` and what a `.tpw` file contains, so a stored
 * project is a valid file. Selection, zoom and undo history are not kept.
 */
export interface PatchWorkShopProjectData {
  version: 1
  // Fixed today; written so a later size change can still read old files.
  canvasSize: typeof CANVAS_SIZE
  // Bottom first, the order the editor draws them in.
  layers: StoredLayer[]
}
