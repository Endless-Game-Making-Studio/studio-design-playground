import type { Ref } from 'vue'
import { createEditorContext } from '~/composables/createEditorContext'
import type { LibraryAsset } from './types'

/** Places the piece if the point is on the board, and says whether it did. */
export type BoardDrop = (clientX: number, clientY: number, asset: LibraryAsset) => boolean

// A mouse or pen press turns into a drag once it moves this far, so a click
// that wobbles a pixel still adds the piece at the centre.
const DRAG_DISTANCE = 4
// A finger has to rest on a tile this long before the piece lifts: a swipe
// that starts on a tile scrolls the library instead.
const TOUCH_HOLD_MS = 250
const TOUCH_SLOP = 8

/**
 * Carrying a piece from the library to the board with pointer events. Native
 * drag and drop didn't do this job: below `lg` the library sits in a modal
 * sheet whose overlay covers the board, so the drop never reached it; WebKit
 * lost the piece's data on the way; and touch screens fire no drag events.
 * The piece follows the pointer as an image at the size it lands at, and the
 * board under the release point places it centred there.
 */
export function usePiecePlacing(zoom: Ref<number>, options: { onPlaced?: () => void } = {}) {
  const carried = ref<LibraryAsset | null>(null)
  let board: BoardDrop | null = null
  let stopSession: (() => void) | null = null
  let swallowClick = false

  function setBoard(drop: BoardDrop | null) {
    board = drop
  }

  // The click that ends a drag released over its own tile must not add a
  // second piece at the centre. It fires right after `pointerup`, so the flag
  // only has to outlive that task.
  function swallowNextClick() {
    swallowClick = true
    setTimeout(() => {
      swallowClick = false
    })
  }

  /** True once for the click that follows a drag; the tile then adds nothing. */
  function consumeClick() {
    const swallowed = swallowClick
    swallowClick = false
    return swallowed
  }

  /** Starts watching a press on a tile; `art` is the tile's image. */
  function press(event: PointerEvent, asset: LibraryAsset, art: HTMLImageElement | null) {
    if (!event.isPrimary || event.button !== 0) return
    stopSession?.()

    const touch = event.pointerType === 'touch'
    const pointerId = event.pointerId
    const start = { x: event.clientX, y: event.clientY }
    let preview: HTMLImageElement | null = null
    let holdTimer = touch ? window.setTimeout(() => lift(start.x, start.y), TOUCH_HOLD_MS) : 0

    function lift(x: number, y: number) {
      holdTimer = 0
      preview = createPreview(asset, art, zoom.value)
      document.body.appendChild(preview)
      follow(x, y)
      carried.value = asset
    }

    function follow(x: number, y: number) {
      if (!preview) return
      preview.style.transform = `translate(${x - preview.offsetWidth / 2}px, ${y - preview.offsetHeight / 2}px)`
    }

    function onMove(moved: PointerEvent) {
      if (moved.pointerId !== pointerId) return
      if (!carried.value) {
        const distance = Math.hypot(moved.clientX - start.x, moved.clientY - start.y)
        if (touch) {
          if (distance > TOUCH_SLOP) stop()
          return
        }
        if (distance < DRAG_DISTANCE) return
        lift(moved.clientX, moved.clientY)
      }
      follow(moved.clientX, moved.clientY)
    }

    function onUp(released: PointerEvent) {
      if (released.pointerId !== pointerId) return
      const asset = carried.value
      stop()
      if (!asset) return
      swallowNextClick()
      if (board?.(released.clientX, released.clientY, asset)) options.onPlaced?.()
    }

    function onCancel(cancelled: PointerEvent) {
      if (cancelled.pointerId === pointerId) stop()
    }

    // Once the piece is lifted, a moving finger carries it instead of
    // scrolling the page. Only a non-passive listener may cancel that.
    function onTouchMove(moved: TouchEvent) {
      if (carried.value && moved.cancelable) moved.preventDefault()
    }

    // A long press would otherwise open the browser's menu for the image.
    function onContextMenu(opened: Event) {
      opened.preventDefault()
    }

    function onKeyDown(key: KeyboardEvent) {
      if (key.key !== 'Escape' || !carried.value) return
      key.preventDefault()
      stop()
      window.addEventListener('pointerup', swallowNextClick, { once: true })
    }

    function stop() {
      if (holdTimer) window.clearTimeout(holdTimer)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('keydown', onKeyDown, true)
      preview?.remove()
      preview = null
      carried.value = null
      stopSession = null
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('keydown', onKeyDown, true)
    stopSession = stop
  }

  function cancel() {
    stopSession?.()
  }

  return { carried: readonly(carried), press, consumeClick, setBoard, cancel }
}

// The art at the size it will land at on the board, held by its centre, as
// the drop point becomes the layer's centre.
function createPreview(asset: LibraryAsset, art: HTMLImageElement | null, zoom: number) {
  const preview = document.createElement('img')
  preview.src = asset.imageUrl
  preview.alt = ''
  preview.dataset.testid = 'piece-preview'
  const width = (art?.naturalWidth || 64) * zoom
  const height = (art?.naturalHeight || 64) * zoom
  Object.assign(preview.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    zIndex: '1000',
    width: `${width}px`,
    height: `${height}px`,
    opacity: '0.8',
    pointerEvents: 'none',
    imageRendering: 'pixelated'
  })
  return preview
}

export type PiecePlacing = ReturnType<typeof usePiecePlacing>

const context = createEditorContext<PiecePlacing>(
  'patchworkshop-piece-placing',
  'The asset library and the board must be rendered inside a PatchWorkShop workspace'
)

export const providePiecePlacing = context.provide
export const usePiecePlacingContext = context.use
