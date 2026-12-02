<script setup lang="ts">
import type { Frame } from '~/composables/pixelStitch/types'
import { drawCheckerboard, renderFrameToCanvas } from '~/composables/pixelStitch/render'

/**
 * One frame as an export will write it, fitted to a square: the checkerboard
 * where the file stays transparent, white where the White background option
 * fills it. The export windows use one (PNG, GIF) or one per frame (a sprite
 * sheet's cells).
 */
const props = withDefaults(defineProps<{
  frame?: Frame
  canvasSize: number
  whiteBackground?: boolean
  /** The square's side in CSS pixels, border included. */
  size?: number
}>(), {
  frame: undefined,
  whiteBackground: false,
  size: 160
})

const { t } = useI18n()

// Drawn at twice the CSS size so the art stays crisp on a high-density screen.
const DENSITY = 2
const canvasRef = ref<HTMLCanvasElement | null>(null)
const inner = computed(() => (props.size - 2) * DENSITY)

function draw() {
  const ctx = canvasRef.value?.getContext('2d')
  if (!ctx) return
  const side = inner.value
  ctx.clearRect(0, 0, side, side)
  if (props.whiteBackground) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, side, side)
  } else {
    drawCheckerboard(ctx, side, side, 10 * DENSITY)
  }
  if (!props.frame) return
  // Flattened at one pixel per pixel, then stretched with smoothing off: drawn
  // straight at a fractional pixel size, neighbouring squares would leave
  // hairline seams between them.
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(renderFrameToCanvas(props.frame, props.canvasSize), 0, 0, side, side)
}

watch(() => [props.frame, props.canvasSize, props.whiteBackground, props.size], () => nextTick(draw), { deep: true })
onMounted(draw)
</script>

<template>
  <div
    class="shrink-0 overflow-hidden rounded-[4px] border border-tb-divider bg-tb-panel"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <canvas
      ref="canvasRef"
      :width="inner"
      :height="inner"
      class="block size-full"
      :style="{ imageRendering: 'pixelated' }"
      role="img"
      :aria-label="t('pixelStitch.export.preview')"
    />
  </div>
</template>
