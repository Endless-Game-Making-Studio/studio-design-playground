<script setup lang="ts">
import type { FraysEndSprite } from '~/composables/patchWorkShop/fraysEnd'
import { FRAYS_END_BACKGROUND, FRAYS_END_HEIGHT, FRAYS_END_WIDTH, MAX_TOWN_ZOOM, MIN_TOWN_ZOOM } from '~/composables/patchWorkShop/fraysEnd'
import type { Point } from '~/composables/patchWorkShop/types'

/**
 * The Fray's End map (Figma 6029:5655): the town art with every house on it.
 * Drag one of your houses to move it, drag anywhere else to look around,
 * scroll or pinch to zoom. The houses stay where they are while the view
 * moves; only a moved house is reported.
 */
const props = defineProps<{
  sprites: FraysEndSprite[]
}>()

const emit = defineEmits<{
  move: [id: string, position: Point]
}>()

const zoom = defineModel<number>('zoom', { default: 1 })

const { t } = useI18n()

const ZOOM_STEPS = [0.125, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]
// A key press moves a house this many map pixels; with Shift, four times as far.
const NUDGE = 4

const viewport = useTemplateRef<HTMLElement>('viewport')
const pan = ref<Point>({ x: 0, y: 0 })

const clampZoom = (value: number) => Math.min(MAX_TOWN_ZOOM, Math.max(MIN_TOWN_ZOOM, value))

/** The zoom that shows the whole map in the space there is. */
function fitZoom() {
  const box = viewport.value?.getBoundingClientRect()
  if (!box || box.width === 0) return 1
  return clampZoom(Math.min(box.width / FRAYS_END_WIDTH, box.height / FRAYS_END_HEIGHT))
}

/** Zooms so that the point `anchor` (from the viewport's centre) stays put. */
function zoomAround(next: number, anchor: Point = { x: 0, y: 0 }) {
  const target = clampZoom(next)
  const ratio = target / zoom.value
  pan.value = {
    x: anchor.x - (anchor.x - pan.value.x) * ratio,
    y: anchor.y - (anchor.y - pan.value.y) * ratio
  }
  zoom.value = target
}

function stepZoom(direction: 1 | -1) {
  const current = zoom.value
  const next = direction === 1
    ? ZOOM_STEPS.find(step => step > current + 0.001)
    : [...ZOOM_STEPS].reverse().find(step => step < current - 0.001)
  zoomAround(next ?? (direction === 1 ? MAX_TOWN_ZOOM : MIN_TOWN_ZOOM))
}

/** Back to the whole map, centred. */
function reset() {
  pan.value = { x: 0, y: 0 }
  zoom.value = fitZoom()
}

onMounted(reset)

defineExpose({ stepZoom, reset })

function fromCentre(event: { clientX: number, clientY: number }): Point {
  const box = viewport.value!.getBoundingClientRect()
  return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 }
}

function onWheel(event: WheelEvent) {
  zoomAround(zoom.value * Math.exp(-event.deltaY * 0.0015), fromCentre(event))
}

// ─── Houses ─────────────────────────────────────────────────────────────────

// Where a house is drawn while it is being dragged; the list catches up when
// the drag ends.
const dragged = ref<{ id: string, position: Point } | null>(null)

const clampToMap = (position: Point): Point => ({
  x: Math.round(Math.min(FRAYS_END_WIDTH / 2, Math.max(-FRAYS_END_WIDTH / 2, position.x))),
  y: Math.round(Math.min(FRAYS_END_HEIGHT / 2, Math.max(-FRAYS_END_HEIGHT / 2, position.y)))
})

function positionOf(sprite: FraysEndSprite) {
  return dragged.value?.id === sprite.id ? dragged.value.position : sprite.position
}

// Other people's houses first, so yours are never hidden under one.
const drawOrder = computed(() => [...props.sprites.filter(sprite => !sprite.mine), ...props.sprites.filter(sprite => sprite.mine)])

function nudge(sprite: FraysEndSprite, event: KeyboardEvent) {
  const step = event.shiftKey ? NUDGE * 4 : NUDGE
  const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
  const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
  if (dx === 0 && dy === 0) return
  event.preventDefault()
  emit('move', sprite.id, clampToMap({ x: sprite.position.x + dx, y: sprite.position.y + dy }))
}

// ─── Pointer ────────────────────────────────────────────────────────────────

type Gesture
  = | { kind: 'house', id: string, start: Point, from: Point }
    | { kind: 'look', start: Point, from: Point }
    | { kind: 'pinch', distance: number, zoom: number }

const pointers = new Map<number, Point>()
let gesture: Gesture | null = null

function pinchDistance() {
  const [a, b] = [...pointers.values()]
  return Math.hypot(a!.x - b!.x, a!.y - b!.y)
}

function pinchCentre(): Point {
  const [a, b] = [...pointers.values()]
  return fromCentre({ clientX: (a!.x + b!.x) / 2, clientY: (a!.y + b!.y) / 2 })
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  viewport.value!.setPointerCapture(event.pointerId)

  // A second finger turns whatever the first was doing into a pinch.
  if (pointers.size === 2) {
    dragged.value = null
    gesture = { kind: 'pinch', distance: pinchDistance(), zoom: zoom.value }
    return
  }

  const start = { x: event.clientX, y: event.clientY }
  const id = (event.target as HTMLElement).closest<HTMLElement>('[data-house]')?.dataset.house
  const sprite = id ? props.sprites.find(candidate => candidate.id === id && candidate.mine) : undefined
  gesture = sprite
    ? { kind: 'house', id: sprite.id, start, from: { ...sprite.position } }
    : { kind: 'look', start, from: { ...pan.value } }
}

function onPointerMove(event: PointerEvent) {
  if (!pointers.has(event.pointerId) || !gesture) return
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (gesture.kind === 'pinch') {
    if (pointers.size === 2) zoomAround(gesture.zoom * pinchDistance() / gesture.distance, pinchCentre())
    return
  }
  const dx = event.clientX - gesture.start.x
  const dy = event.clientY - gesture.start.y
  if (gesture.kind === 'look') {
    pan.value = { x: gesture.from.x + dx, y: gesture.from.y + dy }
  } else {
    dragged.value = { id: gesture.id, position: clampToMap({ x: gesture.from.x + dx / zoom.value, y: gesture.from.y + dy / zoom.value }) }
  }
}

function onPointerUp(event: PointerEvent) {
  pointers.delete(event.pointerId)
  if (gesture?.kind === 'house' && dragged.value) {
    const { id, position } = dragged.value
    emit('move', id, position)
  }
  dragged.value = null
  gesture = null
}

const draggingHouse = computed(() => dragged.value !== null)
</script>

<template>
  <div
    ref="viewport"
    class="relative min-h-0 flex-1 touch-none overflow-hidden select-none"
    :class="draggingHouse ? 'cursor-grabbing' : 'cursor-grab'"
    data-testid="town-map"
    @wheel.prevent="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <div
      class="absolute top-1/2 left-1/2 origin-center"
      :style="{
        width: `${FRAYS_END_WIDTH}px`,
        height: `${FRAYS_END_HEIGHT}px`,
        transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
      }"
    >
      <img
        :src="FRAYS_END_BACKGROUND"
        :alt="t('patchworkshop.fraysEnd.mapAlt')"
        draggable="false"
        class="absolute inset-0 size-full [image-rendering:pixelated]"
      >
      <template v-for="sprite in drawOrder" :key="sprite.id">
        <!-- Your houses take focus and move with the arrow keys too. The
             houses load with CORS, as "Save Fray's End image" loads them
             again for a canvas and must not get a cached non-CORS copy. -->
        <button
          v-if="sprite.mine"
          type="button"
          :data-house="sprite.id"
          :aria-label="t('patchworkshop.fraysEnd.yourHouse')"
          class="absolute -translate-x-1/2 -translate-y-1/2 cursor-move rounded-sm outline-offset-2 outline-tb-focus focus-visible:outline-2"
          :class="dragged?.id === sprite.id ? 'outline-2 outline-dashed' : ''"
          :style="{ left: `${FRAYS_END_WIDTH / 2 + positionOf(sprite).x}px`, top: `${FRAYS_END_HEIGHT / 2 + positionOf(sprite).y}px` }"
          @keydown="nudge(sprite, $event)"
        >
          <img :src="sprite.imageUrl" alt="" crossorigin="anonymous" draggable="false" class="block max-w-none [image-rendering:pixelated]">
        </button>
        <img
          v-else
          :src="sprite.imageUrl"
          :alt="t('patchworkshop.fraysEnd.house')"
          crossorigin="anonymous"
          draggable="false"
          class="absolute max-w-none -translate-x-1/2 -translate-y-1/2 [image-rendering:pixelated]"
          :style="{ left: `${FRAYS_END_WIDTH / 2 + sprite.position.x}px`, top: `${FRAYS_END_HEIGHT / 2 + sprite.position.y}px` }"
        >
      </template>
    </div>
  </div>
</template>
