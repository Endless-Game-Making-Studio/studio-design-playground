<script setup lang="ts">
/**
 * The same little drawing at a board size, so the start screen can show how
 * coarse or fine each size is instead of asking someone to know what "64×64"
 * looks like. Purely illustrative: none of it is project data.
 */
const props = defineProps<{ size: number }>()

const canvasRef = ref<HTMLCanvasElement | null>(null)

// A Threadbare button with a loose red thread, in the colours of the Figma
// start screen (404:7461): ink outline, Loom blue body, a lighter rim at the
// top left and a darker one at the bottom right.
const INK = '#161c2e'
const BODY = '#4697ac'
const LIGHT = '#6ebbbd'
const DARK = '#485884'
const THREAD = '#e76161'

const CENTRE_U = -0.28
const CENTRE_V = -0.08
const RADIUS = 0.62

// Shapes are tested in [-1, 1] space at each pixel's centre, which is what
// lets one description rasterise cleanly at 16 and at 128.
function inButton(u: number, v: number) {
  return Math.hypot(u - CENTRE_U, v - CENTRE_V) <= RADIUS
}

function inHole(u: number, v: number) {
  for (const du of [-0.17, 0.17]) {
    for (const dv of [-0.17, 0.17]) {
      if (Math.hypot(u - CENTRE_U - du, v - CENTRE_V - dv) < 0.085) return true
    }
  }
  return false
}

// At least one pixel thick, so the thread survives the 16×16 board.
function inThread(u: number, v: number, n: number) {
  if (u < 0.3 || u > 0.97) return false
  const centre = 0.46 + 0.12 * Math.sin((u - 0.3) * 11)
  return Math.abs(v - centre) < Math.max(0.05, 1.1 / n)
}

function draw() {
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  const n = props.size
  canvas.width = n
  canvas.height = n
  const centre = (index: number) => ((index + 0.5) / n) * 2 - 1
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && inButton(centre(x), centre(y))

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = centre(x)
      const v = centre(y)
      let colour = ''
      if (filled(x, y)) {
        const edge = !filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1)
        const rim = Math.hypot(u - CENTRE_U, v - CENTRE_V) > RADIUS * 0.74
        const facing = (u - CENTRE_U) + (v - CENTRE_V)
        if (edge || inHole(u, v)) colour = INK
        else if (rim && facing < -0.15) colour = LIGHT
        else if (rim && facing > 0.15) colour = DARK
        else colour = BODY
      } else if (inThread(u, v, n)) {
        colour = THREAD
      }
      if (!colour) continue
      ctx.fillStyle = colour
      ctx.fillRect(x, y, 1, 1)
    }
  }
}

onMounted(draw)
watch(() => props.size, draw)
</script>

<template>
  <canvas ref="canvasRef" class="[image-rendering:pixelated]" aria-hidden="true" />
</template>
