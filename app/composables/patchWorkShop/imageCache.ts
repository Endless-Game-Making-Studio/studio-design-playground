// One `HTMLImageElement` (plus its decoded pixel data, for hit-testing) per
// unique `imageUrl`, shared across every layer that repeats an asset and
// across the canvas's draw pass and its hit-test pass alike — decoding twice
// per asset would be wasted work and would desync "what's drawn" from "what's
// clickable".
interface CacheEntry {
  image: HTMLImageElement
  imageData: ImageData | null
  // Everyone who asked while the image was still loading: every open tab
  // keeps a board mounted, and two of them can wait on the same piece.
  waiting: Set<() => void>
  // Found on first request rather than on load: most images are never selected.
  bounds?: PixelBounds | null
}

// A box in the image's own pixels, 0,0 = its top-left corner.
export interface PixelBounds {
  x: number
  y: number
  width: number
  height: number
}

const cache = new Map<string, CacheEntry>()

/**
 * The image for `url`. While it is still loading, `onLoad` is called once it
 * has, along with every other caller's; `stopWaiting` takes one back.
 */
export function getCachedImage(url: string, onLoad?: () => void): HTMLImageElement {
  const existing = cache.get(url)
  if (existing) {
    if (onLoad && !existing.image.complete) existing.waiting.add(onLoad)
    return existing.image
  }

  const image = new Image()
  const entry: CacheEntry = { image, imageData: null, waiting: new Set(onLoad ? [onLoad] : []) }
  cache.set(url, entry)

  image.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.drawImage(image, 0, 0)
      entry.imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    }
    const waiting = [...entry.waiting]
    entry.waiting.clear()
    for (const listener of waiting) listener()
  }
  image.onerror = () => entry.waiting.clear()
  image.src = url
  return image
}

/** For a board that goes away before the images it asked for have loaded. */
export function stopWaiting(onLoad: () => void) {
  for (const entry of cache.values()) entry.waiting.delete(onLoad)
}

// Alpha channel at a pixel local to the image's own bounds (0,0 = top-left),
// used to let a click on a transparent pixel fall through to the layer below
// instead of selecting whatever's bounding box happens to cover it.
export function alphaAt(url: string, localX: number, localY: number): number {
  const data = cache.get(url)?.imageData
  if (!data) return 0
  const x = Math.floor(localX)
  const y = Math.floor(localY)
  if (x < 0 || y < 0 || x >= data.width || y >= data.height) return 0
  return data.data[(y * data.width + x) * 4 + 3] ?? 0
}

// The smallest box holding every pixel that isn't fully transparent. Most
// pieces carry a transparent margin, and the selection outline hugs what can be
// seen rather than the file's edge. Null until the image has loaded, and for
// an image with nothing visible in it.
export function opaqueBounds(url: string): PixelBounds | null {
  const entry = cache.get(url)
  const data = entry?.imageData
  if (!entry || !data) return null
  if (entry.bounds !== undefined) return entry.bounds

  let left = data.width
  let top = data.height
  let right = -1
  let bottom = -1
  for (let y = 0; y < data.height; y++) {
    for (let x = 0; x < data.width; x++) {
      if (data.data[(y * data.width + x) * 4 + 3] === 0) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  entry.bounds = right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
  return entry.bounds
}
