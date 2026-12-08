// A pixel is stored as the CSS color string painted into it, and an empty
// string means transparent — the same shape the original Pixel Stitch used, so
// project files written by either version stay interchangeable.
export type PixelGrid = string[][]

export interface Layer {
  id: number
  name: string
  data: PixelGrid
  // Hiding a layer and setting it to 0% are the same state, so there is only
  // one of them: hidden *is* zero, here and in the saved project.
  opacity: number
}

export interface Frame {
  id: number
  layers: Layer[]
}

export type PixelTool = 'pencil' | 'eraser' | 'fill' | 'eyedropper' | 'replace' | 'select'

export type SelectionMode = 'selecting' | 'selected' | 'pasting' | null

export interface Selection {
  x: number
  y: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

/** The choices an export window remembers: how big, and what's behind the art. */
export interface ExportSettings {
  scale: number
  whiteBackground: boolean
}

/** Each export window remembers its own last choice. */
export type ExportKind = 'png' | 'gif' | 'sheet'

/** How many ghosts show on each side of the current frame, and the strength of the nearest, in percent. */
export interface OnionSettings {
  previous: number
  next: number
  strength: number
}

export interface ProjectData {
  version: 1
  canvasSize: number
  fps: number
  currentFrameIndex: number
  frames: Frame[]
  // Optional, and only written once a window has been used: the old app reads
  // `version: 1` files and ignores fields it doesn't know, so files stay
  // interchangeable both ways.
  exportSettings?: Partial<Record<ExportKind, ExportSettings>>
  // Optional for the same reason, and only written once it differs from the
  // defaults.
  onionSettings?: OnionSettings
}

/**
 * What the start screen lists about a project without loading its pixels. The
 * pixels live in their own storage entry, in the same shape as a project file.
 */
export interface ProjectSummary {
  id: string
  name: string
  canvasSize: number
  createdAt: number
  updatedAt: number
}

/** Which projects are open as tabs, in order, and which one is in front. */
export interface Workspace {
  open: string[]
  // None means the start screen is showing.
  active: string | null
}

export { PROJECT_NAME_MAX } from '../toolProjects/store'

export const DEFAULT_CANVAS_SIZE = 32

export const CANVAS_SIZES = [16, 32, 64, 128] as const

// The artboard has a size of its own rather than shrinking to fit the window,
// so opening the animation panel scrolls the area around it instead of
// squeezing the drawing. Every canvas size divides this evenly.
export const ARTBOARD_SIZE = 512

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 8

// The sizes worth going to directly. Anything between them is what the wheel
// is for, so a value the wheel stopped on ticks nothing in this list.
export const ZOOM_PRESETS = [0.5, 1, 2, 4, 8] as const

// Undo goes back 10 steps. A drawing step keeps full copies of the layer's
// grid, so an unbounded stack would hold the whole session's artwork in memory.
export const MAX_HISTORY_STEPS = 10
