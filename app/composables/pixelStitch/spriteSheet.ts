import type { ExportSettings, Frame, PixelGrid } from './types'
import { renderFrameToCanvas } from './render'
import { DEFAULT_EXPORT_SETTINGS } from './exportSettings'
import { createLayer } from './project'
import { formatPixel } from './pixel'

export interface SpriteSheetConfig {
  columns: number
  rows: number
  frameWidth: number
  frameHeight: number
}

export function exportSpriteSheet(
  frames: Frame[],
  canvasSize: number,
  columns: number,
  { scale, whiteBackground }: ExportSettings = DEFAULT_EXPORT_SETTINGS
): string {
  const rows = Math.ceil(frames.length / columns)
  const cell = canvasSize * scale
  const sheet = document.createElement('canvas')
  sheet.width = cell * columns
  sheet.height = cell * rows
  const ctx = sheet.getContext('2d')
  if (!ctx) throw new Error('Could not get a 2D context for the sprite sheet')

  // The white goes under the whole sheet, so the empty cells after the last
  // frame are white too rather than holes.
  if (whiteBackground) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, sheet.width, sheet.height)
  }
  frames.forEach((frame, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    ctx.drawImage(renderFrameToCanvas(frame, canvasSize, { scale, whiteBackground: false }), column * cell, row * cell)
  })

  return sheet.toDataURL('image/png')
}

export function importSpriteSheet(
  imageData: ImageData,
  config: SpriteSheetConfig,
  canvasSize: number
): Frame[] {
  const frames: Frame[] = []
  const totalFrames = config.columns * config.rows

  for (let index = 0; index < totalFrames; index++) {
    const startX = (index % config.columns) * config.frameWidth
    const startY = Math.floor(index / config.columns) * config.frameHeight

    const data: PixelGrid = Array.from({ length: canvasSize }, () => Array(canvasSize).fill(''))

    for (let y = 0; y < config.frameHeight && y < canvasSize; y++) {
      for (let x = 0; x < config.frameWidth && x < canvasSize; x++) {
        const pixel = ((startY + y) * imageData.width + (startX + x)) * 4
        const alpha = imageData.data[pixel + 3]!
        if (alpha === 0) continue
        // Alpha kept (`#RRGGBBAA` below full): a sprite sheet can carry
        // partial alpha, and dropping it would harden soft edges into solid
        // pixels.
        data[y]![x] = formatPixel([imageData.data[pixel]!, imageData.data[pixel + 1]!, imageData.data[pixel + 2]!, alpha])
      }
    }

    frames.push({
      id: Date.now() + index,
      layers: [{ ...createLayer(canvasSize, Date.now() + index, 'Layer 1'), data }]
    })
  }

  return frames
}
