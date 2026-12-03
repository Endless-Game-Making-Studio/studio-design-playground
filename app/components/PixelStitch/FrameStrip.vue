<script setup lang="ts">
import type { Frame } from '~/composables/pixelStitch/types'
import { compositeLayers, drawCheckerboard } from '~/composables/pixelStitch/render'
import { usePixelStitchContext } from '~/composables/usePixelStitchContext'

const editor = usePixelStitchContext()
const { t } = useI18n()

const PREVIEW_SIZE = 88

const previewRefs = ref<HTMLCanvasElement[]>([])

function drawPreview(canvas: HTMLCanvasElement | undefined, frame: Frame) {
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  ctx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE)
  drawCheckerboard(ctx, PREVIEW_SIZE, PREVIEW_SIZE, 8)
  compositeLayers(ctx, frame.layers, editor.canvasSize.value, PREVIEW_SIZE / editor.canvasSize.value)
}

function drawAllPreviews() {
  editor.frames.value.forEach((frame, index) => drawPreview(previewRefs.value[index], frame))
}

// Deep: drawing mutates the pixel arrays in place, so the thumbnails would
// otherwise only refresh when a frame is added or removed.
watch(
  [() => editor.frames.value, () => editor.canvasSize.value],
  () => nextTick(drawAllPreviews),
  { deep: true, immediate: true }
)

onMounted(() => nextTick(drawAllPreviews))

// Native drag rather than a drag-and-drop library: reordering a handful of
// thumbnails needs an index swap, not a physics-animated sortable list.
const dragIndex = ref<number | null>(null)

function onDrop(target: number) {
  const from = dragIndex.value
  dragIndex.value = null
  if (from !== null) editor.reorderFrames(from, target)
}

// With onion skin on, every frame that casts a ghost carries the colour of
// that ghost: an outline on the tile, not a band inside it, so the thumbnail
// itself stays readable.
function tileState(index: number) {
  const current = editor.currentFrameIndex.value
  if (index === current) return 'selected'
  if (editor.onionSkin.value) {
    const { previous, next } = editor.onionSettings.value
    if (index < current && index >= current - previous) return 'previous'
    if (index > current && index <= current + next) return 'next'
  }
  return 'default'
}
</script>


<template>
  <!-- 10px between tiles. The 3px at the foot leaves room for the tiles' hard
       shadow, which the horizontal scroller would otherwise clip. -->
  <section class="flex h-full items-start gap-2.5 overflow-x-auto pb-[3px]">
    <ThreadbareFrameTile
      v-for="(frame, index) in editor.frames.value"
      :key="frame.id"
      :state="tileState(index)"
      :label="String(index + 1)"
      class="cursor-grab transition-opacity active:cursor-grabbing"
      :class="dragIndex === index ? 'opacity-50' : ''"
      draggable="true"
      @click="editor.selectFrame(index)"
      @dragstart="dragIndex = index"
      @dragend="dragIndex = null"
      @dragover.prevent
      @drop.prevent="onDrop(index)"
    >
      <canvas
        :ref="element => { if (element) previewRefs[index] = element as HTMLCanvasElement }"
        :width="PREVIEW_SIZE"
        :height="PREVIEW_SIZE"
        class="aspect-square max-h-full"
        :style="{ imageRendering: 'pixelated' }"
      />
      <template #actions>
        <UTooltip :text="t('pixelStitch.frames.duplicate')">
          <UButton
            icon="lucide:copy"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="t('pixelStitch.frames.duplicate')"
            class="tb:size-6 shrink-0"
            @click.stop="editor.duplicateFrame(index)"
          />
        </UTooltip>
        <UTooltip :text="t('pixelStitch.frames.delete')">
          <HoldToConfirm
            :label="t('pixelStitch.frames.delete')"
            :disabled="editor.frames.value.length === 1"
            size="sm"
            @confirm="editor.deleteFrame(index)"
          />
        </UTooltip>
      </template>
    </ThreadbareFrameTile>

    <!-- The Add button left the header: a new frame appears at the end of the
         strip, so the control that makes one belongs there. -->
    <UTooltip :text="t('pixelStitch.frames.addTooltip')">
      <ThreadbareFrameTile
        state="add"
        as="button"
        type="button"
        class="cursor-pointer"
        :aria-label="t('pixelStitch.frames.addTooltip')"
        @click="editor.addFrame()"
      >
        <Icon name="lucide:plus" class="size-5" />
      </ThreadbareFrameTile>
    </UTooltip>
  </section>
</template>
