<script setup lang="ts">
import type { PatchWorkShopProjectData } from '~/composables/patchWorkShop/types'
import { readLayers } from '~/composables/patchWorkShop/persistence'
import { exportCompositionToPng } from '~/composables/patchWorkShop/pngExport'

/**
 * A saved composition drawn small, for the start screen's list. Drawn from the
 * stored project each time rather than kept as an image, so it can't fall out
 * of step with the project. An empty project, or one not loaded, is an empty
 * box.
 */
const props = defineProps<{
  data: PatchWorkShopProjectData | null
}>()

const url = ref<string | null>(null)
// A newer project can arrive while an older one is still being drawn; only
// the latest may land.
let serial = 0

function release() {
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = null
}

async function draw() {
  const run = ++serial
  const layers = props.data ? readLayers(props.data).layers.filter(layer => layer.visible) : []
  if (layers.length === 0) {
    release()
    return
  }
  const blob = await exportCompositionToPng(layers, 1).catch(() => null)
  if (run !== serial) return
  release()
  if (blob) url.value = URL.createObjectURL(blob)
}

watch(() => props.data, draw)
onMounted(draw)
onBeforeUnmount(() => {
  serial++
  release()
})
</script>

<template>
  <span class="grid size-7 shrink-0 place-items-center overflow-hidden rounded-[3px] border border-tb-divider bg-tb-panel">
    <img v-if="url" :src="url" alt="" class="size-full object-contain">
  </span>
</template>
