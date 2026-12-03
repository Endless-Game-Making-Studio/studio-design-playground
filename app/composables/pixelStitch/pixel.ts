import type { Frame } from './types'

/** A pixel's channels, each 0–255, alpha last. */
export type Rgba = [number, number, number, number]

const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value)))
const hexByte = (value: number) => channel(value).toString(16).padStart(2, '0')

/**
 * Reads a stored pixel: `#RRGGBB`, `#RRGGBBAA`, or the `rgba(r, g, b, a)` /
 * `rgb(r, g, b)` the old app writes for half-opaque paint and sprite sheets.
 * Null for an empty pixel or anything else.
 */
export function parsePixel(value: string): Rgba | null {
  const text = value.trim()
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(text)
  if (hex) {
    const rgb = Number.parseInt(hex[1]!, 16)
    const alpha = hex[2] ? Number.parseInt(hex[2], 16) : 255
    return [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, alpha]
  }
  const css = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(text)
  if (!css) return null
  const alpha = css[4] === undefined ? 1 : Number(css[4])
  return [channel(Number(css[1])), channel(Number(css[2])), channel(Number(css[3])), channel(alpha * 255)]
}

/**
 * How the grid stores a colour: empty when fully transparent, `#RRGGBB` when
 * fully opaque (what every pixel was before opacity, and what the old app
 * writes), `#RRGGBBAA` in between. Upper case, like the colour block's codes.
 */
export function formatPixel([r, g, b, a]: Rgba): string {
  const alpha = channel(a)
  if (alpha === 0) return ''
  return `#${hexByte(r)}${hexByte(g)}${hexByte(b)}${alpha === 255 ? '' : hexByte(alpha)}`.toUpperCase()
}

/** A stored pixel in the grid's own format. Text that isn't a colour is left as it is. */
export function normalizePixel(value: string): string {
  if (!value) return ''
  const rgba = parsePixel(value)
  return rgba ? formatPixel(rgba) : value
}

/**
 * Rewrites every pixel of every layer in the grid's format, in place. Run on
 * whatever comes from outside: an old-app project's rgba() pixels become
 * `#RRGGBBAA`, so painting, undo and saving only ever see one format.
 */
export function normalizeFrames(frames: Frame[]) {
  for (const frame of frames) {
    if (!Array.isArray(frame?.layers)) continue
    for (const layer of frame.layers) {
      if (!Array.isArray(layer?.data)) continue
      layer.data = layer.data.map(row => Array.isArray(row) ? row.map(pixel => typeof pixel === 'string' ? normalizePixel(pixel) : '') : row)
    }
  }
}

/**
 * `color` (`#RRGGBB`) at `opacity` (0–1) laid over the pixel `under`
 * (source-over), in the grid's format. At full opacity this is `color` itself,
 * so a solid brush paints exactly as it always has. A pixel that isn't a
 * colour counts as empty.
 */
export function blendPixel(under: string, color: string, opacity: number): string {
  if (opacity >= 1) return color
  const source = parsePixel(color)
  if (!source) return under
  // The alpha the grid can store, so painting over empty lands exactly the
  // value a second stroke will read back.
  const alpha = channel(opacity * 255) / 255
  if (alpha === 0) return under
  const below = (under && parsePixel(under)) || null
  const belowAlpha = below ? below[3] / 255 : 0
  const outAlpha = alpha + belowAlpha * (1 - alpha)
  const mix = (index: 0 | 1 | 2) =>
    (source[index] * alpha + (below ? below[index] : 0) * belowAlpha * (1 - alpha)) / outAlpha
  return formatPixel([mix(0), mix(1), mix(2), outAlpha * 255])
}
