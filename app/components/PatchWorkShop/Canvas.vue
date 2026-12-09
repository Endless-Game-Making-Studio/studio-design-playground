<script setup lang="ts">
import type { LibraryAsset, Point } from '~/composables/patchWorkShop/types'
import { CANVAS_SIZE, MAX_ZOOM, MIN_ZOOM, ZOOM_PRESETS } from '~/composables/patchWorkShop/types'
import { alphaAt, getCachedImage, opaqueBounds, stopWaiting } from '~/composables/patchWorkShop/imageCache'
import { layerOrigin } from '~/composables/patchWorkShop/geometry'
import { usePatchWorkShopContext } from '~/composables/usePatchWorkShopContext'
import { usePiecePlacingContext } from '~/composables/patchWorkShop/piecePlacing'

const editor = usePatchWorkShopContext()
const { t } = useI18n()

const containerRef = ref<HTMLElement | null>(null)
const boardRef = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

// Bumped by every redraw, so the selection outline is worked out again once
// an image it depends on has loaded (a load triggers a redraw).
const drawCount = ref(0)

function redraw() {
  const canvas = canvasEl.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return

  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

  for (const layer of editor.layers.value) {
    if (!layer.visible) continue
    const image = getCachedImage(layer.imageUrl, redraw)
    if (!image.complete || image.naturalWidth === 0) continue

    const origin = layerOrigin(layer, image)
    ctx.globalAlpha = layer.opacity
    ctx.drawImage(image, origin.x, origin.y)
  }
  ctx.globalAlpha = 1
  drawCount.value++
}

// ─── Selection outline ──────────────────────────────────────────────────────

// Drawn over the canvas rather than into it, in screen pixels: its lines stay
// 2 px at any zoom, and the PNG export and hit-testing never see it. It hugs
// the layer's visible pixels, not the image file's transparent margin.
const SELECTION_GAP = 3

const selectionBox = computed(() => {
  // Read only to subscribe: the bounds below come from a cache Vue can't see.
  void drawCount.value
  const selected = editor.selectedLayer.value
  if (!selected) return null
  const image = getCachedImage(selected.imageUrl)
  const bounds = opaqueBounds(selected.imageUrl)
  if (!image.complete || image.naturalWidth === 0 || !bounds) return null

  const origin = layerOrigin(selected, image)
  const scale = editor.zoom.value
  return {
    left: `${(origin.x + bounds.x) * scale - SELECTION_GAP}px`,
    top: `${(origin.y + bounds.y) * scale - SELECTION_GAP}px`,
    width: `${bounds.width * scale + SELECTION_GAP * 2}px`,
    height: `${bounds.height * scale + SELECTION_GAP * 2}px`
  }
})

const sizeLine = computed(() => {
  const count = editor.layers.value.length
  return t('patchworkshop.canvas.sizeLine', { width: CANVAS_SIZE, height: CANVAS_SIZE, count }, count)
})

watch(editor.layers, redraw, { deep: true })
onMounted(redraw)
onBeforeUnmount(() => stopWaiting(redraw))

// ─── Zoom and panning ───────────────────────────────────────────────────────

const scaledSize = computed(() => CANVAS_SIZE * editor.zoom.value)

const sizeLineRef = ref<HTMLElement | null>(null)
const SIZE_LINE_GAP = 18

// The board opens at the editor's zoom when it fits its area there, and
// otherwise at the largest preset that does, so a tablet or a phone never
// opens on a cropped board. Worked out once, the first time the area has a
// size: a tab restored behind another has none until it comes to the front.
let fitted = false
let fitObserver: ResizeObserver | null = null

function fitOnce() {
  const container = containerRef.value
  if (fitted || !container || container.clientWidth === 0 || container.clientHeight === 0) return
  fitted = true
  fitObserver?.disconnect()

  const style = getComputedStyle(container)
  const width = container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const height = container.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    - (sizeLineRef.value?.offsetHeight ?? 0) - SIZE_LINE_GAP
  const room = Math.min(width, height)
  if (CANVAS_SIZE * editor.zoom.value <= room) return
  editor.setZoom([...ZOOM_PRESETS].reverse().find(preset => CANVAS_SIZE * preset <= room) ?? MIN_ZOOM)
}

onMounted(() => {
  if (!containerRef.value) return
  fitObserver = new ResizeObserver(fitOnce)
  fitObserver.observe(containerRef.value)
})
onBeforeUnmount(() => fitObserver?.disconnect())

// Anchored to the pointer: zooming to the centre of the area makes people
// chase the part they were looking at.
async function onWheel(event: WheelEvent) {
  const container = containerRef.value
  const board = boardRef.value
  if (!container || !board) return
  event.preventDefault()

  const before = board.getBoundingClientRect()
  const u = (event.clientX - before.left) / before.width
  const v = (event.clientY - before.top) / before.height

  const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, editor.zoom.value * Math.exp(-event.deltaY * 0.0015)))
  if (next === editor.zoom.value) return
  editor.setZoom(next)

  await nextTick()
  const after = board.getBoundingClientRect()
  container.scrollLeft += after.left + u * after.width - event.clientX
  container.scrollTop += after.top + v * after.height - event.clientY
}

// ─── Pixel-perfect hit-testing ──────────────────────────────────────────────

// Client coordinates -> canvas logical pixels, undoing both the CSS zoom
// transform and any difference between the canvas's backing resolution and
// its rendered size.
function toCanvasPoint(clientX: number, clientY: number): Point | null {
  const canvas = canvasEl.value
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  return {
    x: ((clientX - rect.left) * (canvas.width / rect.width)),
    y: ((clientY - rect.top) * (canvas.height / rect.height))
  }
}

// Topmost layer first; a transparent pixel passes the hit through to
// whatever's underneath instead of claiming the click for its bounding box.
function hitTestLayer(point: Point): string | null {
  const layers = editor.layers.value
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]!
    if (!layer.visible) continue
    const image = getCachedImage(layer.imageUrl)
    if (!image.complete || image.naturalWidth === 0) continue

    const origin = layerOrigin(layer, image)
    const localX = point.x - origin.x
    const localY = point.y - origin.y
    if (localX < 0 || localY < 0 || localX >= image.width || localY >= image.height) continue
    if (alphaAt(layer.imageUrl, localX, localY) > 0) return layer.id
  }
  return null
}

// ─── Drag to move ───────────────────────────────────────────────────────────

const dragging = ref(false)
let dragStart = { pointerX: 0, pointerY: 0, layerX: 0, layerY: 0 }

function onCanvasPointerDown(event: PointerEvent) {
  const point = toCanvasPoint(event.clientX, event.clientY)
  const hitId = point ? hitTestLayer(point) : null
  editor.selectLayer(hitId)
  if (!hitId) return

  const layer = editor.findLayer(hitId)
  if (!layer || layer.locked) return

  canvasEl.value?.setPointerCapture(event.pointerId)
  dragging.value = true
  dragStart = { pointerX: event.clientX, pointerY: event.clientY, layerX: layer.position.x, layerY: layer.position.y }
}

function onCanvasPointerMove(event: PointerEvent) {
  if (!dragging.value || !editor.selectedLayerId.value) return

  const scale = editor.zoom.value
  const dx = (event.clientX - dragStart.pointerX) / scale
  const dy = (event.clientY - dragStart.pointerY) / scale
  editor.moveLayerLive(editor.selectedLayerId.value, {
    x: Math.round(dragStart.layerX + dx),
    y: Math.round(dragStart.layerY + dy)
  })
}

function onCanvasPointerUp() {
  if (dragging.value) editor.endLayerMove()
  dragging.value = false
}

// ─── Drop to place ──────────────────────────────────────────────────────────

const placing = usePiecePlacingContext()

// The drop point becomes the new layer's centre, so the coordinate math mirrors
// the draw call above in reverse: screen space -> canvas logical pixels (the
// canvas can render larger or smaller than its 256 logical size) -> an offset
// from canvas-center. Only the part of the board inside the scroll area
// counts: the rest is hidden under the panels around it.
function placeAt(clientX: number, clientY: number, asset: LibraryAsset): boolean {
  const container = containerRef.value
  const canvas = canvasEl.value
  if (!container || !canvas) return false
  const within = (rect: DOMRect) => clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom
  if (!within(container.getBoundingClientRect()) || !within(canvas.getBoundingClientRect())) return false

  const point = toCanvasPoint(clientX, clientY)
  if (!point) return false
  editor.addLayer(asset, {
    x: Math.round(point.x - CANVAS_SIZE / 2),
    y: Math.round(point.y - CANVAS_SIZE / 2)
  })
  return true
}

onMounted(() => placing.setBoard(placeAt))
onBeforeUnmount(() => placing.setBoard(null))
</script>

<template>
  <!-- Auto margins rather than centring the flex row: when the board is wider
       than the stage, centring would push its top and left out of reach of
       the scrollbars. -->
  <div
    ref="containerRef"
    class="relative flex min-h-0 w-full flex-1 overflow-auto p-7"
    @wheel="onWheel"
  >
    <div class="m-auto flex flex-col items-center gap-[18px]">
      <!-- Two nested boxes, as in Pixel Stitch: the outer one has the board's
           size on screen (for the scroll area, the patch stitch and the
           checkerboard), the inner one the transform. The checkerboard is a
           background under the canvas, so the PNG and hit-testing never see
           it; one square is 16 art pixels. The clip keeps the outline of a
           piece pushed past the edge inside the board, as the art is. -->
      <div
        class="patch-stitch relative overflow-hidden bg-[repeating-conic-gradient(var(--tb-track)_0_25%,var(--tb-panel)_0_50%)]"
        :style="{ width: `${scaledSize}px`, height: `${scaledSize}px`, backgroundSize: `${32 * editor.zoom.value}px ${32 * editor.zoom.value}px` }"
      >
        <div
          ref="boardRef"
          :style="{ width: `${CANVAS_SIZE}px`, height: `${CANVAS_SIZE}px`, transform: `scale(${editor.zoom.value})`, transformOrigin: 'top left' }"
        >
          <canvas
            ref="canvasEl"
            :width="CANVAS_SIZE"
            :height="CANVAS_SIZE"
            class="block cursor-pointer touch-none"
            :style="{ imageRendering: 'pixelated' }"
            :aria-label="t('patchworkshop.canvas.label')"
            @pointerdown="onCanvasPointerDown"
            @pointermove="onCanvasPointerMove"
            @pointerup="onCanvasPointerUp"
            @pointercancel="onCanvasPointerUp"
          />
        </div>

        <!-- A white band under a dashed ink line: one colour alone vanishes
             over art of the same colour. -->
        <div
          v-if="selectionBox"
          class="pointer-events-none absolute border-2 border-white shadow-[0_0_0_1px_white]"
          :style="selectionBox"
          data-testid="selection-outline"
        >
          <div class="absolute -inset-0.5 border-2 border-dashed border-tb-ink" />
        </div>
      </div>

      <p ref="sizeLineRef" class="text-xs text-tb-muted tabular-nums">
        {{ sizeLine }}
      </p>
    </div>
  </div>
</template>
