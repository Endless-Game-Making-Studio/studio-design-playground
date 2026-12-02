import type { Frame, Layer, PixelGrid } from './types'

export function emptyGrid(size: number): PixelGrid {
  return Array.from({ length: size }, () => Array(size).fill(''))
}

export function cloneGrid(grid: PixelGrid): PixelGrid {
  return grid.map(row => [...row])
}

// The name is the caller's business: it used to default to the id, and since
// ids are timestamps every new layer arrived called "Layer 1788879817697".
export function createLayer(size: number, id: number, name: string): Layer {
  return { id, name, data: emptyGrid(size), opacity: 1 }
}

export function createFrame(size: number, id: number): Frame {
  return { id, layers: [createLayer(size, id, 'Layer 1')] }
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const value = hex.replace('#', '').trim()
  if (value.length !== 6) return null
  const parsed = Number.parseInt(value, 16)
  if (Number.isNaN(parsed)) return null
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255]
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex)
  return rgb ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})` : hex
}

export function isHexColor(color: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(color)
}
