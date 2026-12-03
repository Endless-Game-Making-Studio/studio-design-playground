import type { ExportSettings, Frame, Layer } from './types'
import { DEFAULT_EXPORT_SETTINGS } from './exportSettings'

// Every export path and every preview flattens the same way — layers with any
// opacity left, bottom-up at that opacity — so the compositing lives here once
// rather than being re-derived in the canvas, the previews and three exporters.
export function compositeLayers(
  ctx: CanvasRenderingContext2D,
  layers: Layer[],
  canvasSize: number,
  pixelSize = 1,
  // `tint` flattens every pixel to one color and `alpha` scales the whole
  // stack — together they're what turns a frame into an onion-skin ghost.
  // `alpha` has to multiply into each layer's own opacity rather than be set
  // beforehand, since the loop below assigns globalAlpha per layer.
  tint?: string,
  alpha = 1
) {
  for (const layer of layers) {
    if (layer.opacity === 0) continue
    ctx.globalAlpha = layer.opacity * alpha
    for (let y = 0; y < canvasSize; y++) {
      for (let x = 0; x < canvasSize; x++) {
        const color = layer.data[y]?.[x]
        if (!color) continue
        ctx.fillStyle = tint ?? color
        ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize)
      }
    }
  }
  ctx.globalAlpha = 1
}

// The transparency checkerboard. Light-on-light to match the platform's light
// surfaces — the original drew near-black squares for its dark theme, which
// would read as a filled background here.
export function drawCheckerboard(ctx: CanvasRenderingContext2D, width: number, height: number, squareSize: number) {
  for (let y = 0; y < height; y += squareSize) {
    for (let x = 0; x < width; x += squareSize) {
      const evenRow = (y / squareSize) % 2 === 0
      const evenColumn = (x / squareSize) % 2 === 0
      ctx.fillStyle = evenRow === evenColumn ? '#f8fafc' : '#e2e8f0'
      ctx.fillRect(x, y, squareSize, squareSize)
    }
  }
}

// Flattens one frame onto an offscreen canvas, each board pixel drawn as a
// `scale` × `scale` square (nearest neighbour by construction, since nothing
// is resampled). What PNG/GIF/sprite-sheet export all need before they diverge.
// The white goes down before the layers, so a half-opaque layer blends over it
// the way it does over the board.
export function renderFrameToCanvas(
  frame: Frame,
  canvasSize: number,
  { scale, whiteBackground }: ExportSettings = DEFAULT_EXPORT_SETTINGS
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvasSize * scale
  canvas.height = canvasSize * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  if (whiteBackground) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  compositeLayers(ctx, frame.layers, canvasSize, scale)
  return canvas
}

export function frameToBlob(frame: Frame, canvasSize: number, settings?: ExportSettings): Promise<Blob | null> {
  return new Promise(resolve => renderFrameToCanvas(frame, canvasSize, settings).toBlob(resolve, 'image/png'))
}
