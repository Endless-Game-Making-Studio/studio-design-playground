<script setup lang="ts">
import type { Frame } from '~/composables/pixelStitch/types'

/**
 * Import → Image when the picked image is a size the start screen offers but
 * not this board's (Figma 8.1): open it as a project of its own at its size,
 * or squeeze it into this board as before. Closing the window imports nothing.
 */
defineProps<{
  fileName: string
  imageSize: number
  /** The image at its own size, as the new project would start. */
  imageFrame: Frame
  boardSize: number
  /** The image fitted to this board, as Fit into this board would paint it. */
  boardFrame: Frame
}>()

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  newProject: []
  fit: []
}>()

const { t } = useI18n()

function choose(choice: 'newProject' | 'fit') {
  if (choice === 'newProject') emit('newProject')
  else emit('fit')
  open.value = false
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('pixelStitch.importSize.title')"
    :close="{ color: 'neutral', variant: 'outline' }"
  >
    <template #body>
      <div class="flex flex-col gap-5">
        <p class="flex min-w-0 gap-2 text-[13px]">
          <span class="truncate text-tb-ink">{{ fileName }}</span>
          <span class="shrink-0 text-tb-muted tabular-nums">{{ t('pixelStitch.importSize.size', { size: imageSize }) }}</span>
        </p>

        <div class="flex flex-wrap gap-6">
          <figure class="flex flex-col gap-2 text-[13px]">
            <span class="font-medium text-tb-ink">{{ t('pixelStitch.importSize.newProject') }}</span>
            <PixelStitchExportPreview
              :frame="imageFrame"
              :canvas-size="imageSize"
              :size="200"
              :label="t('pixelStitch.importSize.newProjectPreview', { size: imageSize })"
            />
            <figcaption class="text-tb-muted tabular-nums">{{ t('pixelStitch.importSize.size', { size: imageSize }) }}</figcaption>
          </figure>
          <figure class="flex flex-col gap-2 text-[13px]">
            <span class="font-medium text-tb-ink">{{ t('pixelStitch.importSize.thisBoard') }}</span>
            <PixelStitchExportPreview
              :frame="boardFrame"
              :canvas-size="boardSize"
              :size="200"
              :label="t('pixelStitch.importSize.thisBoardPreview', { size: boardSize })"
            />
            <figcaption class="text-tb-muted tabular-nums">{{ t('pixelStitch.importSize.size', { size: boardSize }) }}</figcaption>
          </figure>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-3">
        <UButton :label="t('pixelStitch.importSize.fit')" color="neutral" variant="outline" @click="choose('fit')" />
        <UButton :label="t('pixelStitch.importSize.openAsNew')" color="primary" @click="choose('newProject')" />
      </div>
    </template>
  </UModal>
</template>
