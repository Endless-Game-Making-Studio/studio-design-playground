import type { Frame, PixelGrid, ProjectData } from './types'
import { CANVAS_SIZES } from './types'
import { cloneGrid, createFrame, emptyGrid } from './project'
import { emptyProject } from '~/composables/usePixelStitchProjects'

/**
 * Importing an image whose size isn't the board's (issue #73): the board size
 * is fixed when a project is created, so a square image the start screen could
 * have made a board for is offered as a project of its own.
 */

/** What the Import image window shows: the image at its own size and fitted to the board. */
export interface ImportSizeOffer {
  fileName: string
  grid: PixelGrid
  imageFrame: Frame
  boardFrame: Frame
}

/** Only the sizes the start screen offers, and only when the board is another one. */
export function offersNewProject(width: number, height: number, boardSize: number) {
  return width === height && width !== boardSize && (CANVAS_SIZES as readonly number[]).includes(width)
}

/** The file's name as a project name: what someone called the image, minus `.png`. */
export function projectNameFromFile(fileName: string) {
  return fileName.replace(/\.[^.]*$/, '')
}

// The same rasterising as the Image import that fits into the board: smoothing
// off, and anything half-transparent or less left empty.
export function imageToGrid(image: CanvasImageSource, size: number): PixelGrid {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const grid = emptyGrid(size)
  if (!ctx) return grid
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image, 0, 0, size, size)

  const { data } = ctx.getImageData(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4
      if (data[offset + 3]! <= 128) continue
      const hex = [data[offset]!, data[offset + 1]!, data[offset + 2]!]
        .map(channel => channel.toString(16).padStart(2, '0'))
        .join('')
      grid[y]![x] = `#${hex}`.toUpperCase()
    }
  }
  return grid
}

export function singleLayerFrame(grid: PixelGrid, id = Date.now()): Frame {
  const frame = createFrame(grid.length, id)
  frame.layers[0]!.data = grid
  return frame
}

// A copy, so the window's preview and the new project's drawing never share
// rows.
export function projectFromGrid(grid: PixelGrid): ProjectData {
  const project = emptyProject(grid.length)
  project.frames[0]!.layers[0]!.data = cloneGrid(grid)
  return project
}

// The new tab's editor doesn't exist yet when the project is created, so the
// notice waits here, keyed by project id, until that tab mounts and takes it.
const pendingNotices = new Map<string, string>()

export function noticeOnOpen(projectId: string, text: string) {
  pendingNotices.set(projectId, text)
}

export function takeNoticeOnOpen(projectId: string) {
  const text = pendingNotices.get(projectId)
  pendingNotices.delete(projectId)
  return text
}
