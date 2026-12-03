<script setup lang="ts">
import type { OpenedFile } from '~/composables/pixelStitch/host'
import { usePixelStitchHost } from '~/composables/pixelStitch/host'
import { imageFileType } from '~/composables/pixelStitch/fileTypes'
import { countStepperButton, countStepperUi } from '~/composables/pixelStitch/countStepper'

/**
 * Import → Sprite sheet: an image file and the grid to slice it by. The
 * export has its own window (`SheetExportWindow`), shared with PNG and GIF.
 */
const props = defineProps<{
  frameCount: number
}>()

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  import: [file: Blob, columns: number, rows: number]
}>()

const { t } = useI18n()

const columns = ref(4)
const rows = ref(1)
const file = ref<OpenedFile | null>(null)
// This window has no notice line of its own, so a file that was picked but
// couldn't be read shows its error on the field instead.
const openFailed = ref(false)

// Reset per open so a previous run's file doesn't get re-imported by accident,
// and default the row count to whatever squares off the current frames.
watch(open, (isOpen) => {
  if (!isOpen) return
  columns.value = 4
  rows.value = Math.max(1, Math.ceil(props.frameCount / 4))
  file.value = null
  openFailed.value = false
})

// Figma's field labels: Inter 13, medium, in ink, 8 px above the field.
const fieldUi = { label: 'text-[13px] font-medium text-tb-ink', container: 'mt-2' }

// The file comes through the host's Open window, like every other import, so a
// desktop build shows its native dialog here too. Cancelling keeps whatever
// was picked before.
async function chooseFile() {
  try {
    const picked = await usePixelStitchHost().openFile({ types: [imageFileType(t)] })
    if (picked) file.value = picked
    openFailed.value = false
  } catch (error) {
    console.error(`Pixel Stitch: ${String(error)}`)
    openFailed.value = true
  }
}

function confirm() {
  if (file.value) emit('import', file.value.data, Math.max(1, columns.value), Math.max(1, rows.value))
  open.value = false
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('pixelStitch.sheet.importTitle')"
    :close="{ color: 'neutral', variant: 'outline' }"
  >
    <template #body>
      <div class="flex flex-col gap-5">
        <UFormField
          :label="t('pixelStitch.sheet.imageFile')"
          :ui="fieldUi"
          :error="openFailed ? t('pixelStitch.toast.failedToOpenFile') : false"
        >
          <div class="flex min-w-0 items-center gap-3">
            <UButton
              :label="t('pixelStitch.sheet.chooseFile')"
              icon="lucide:image-plus"
              color="neutral"
              variant="outline"
              size="sm"
              class="shrink-0"
              @click="chooseFile"
            />
            <span class="truncate text-[13px]" :class="file ? 'text-tb-ink' : 'text-tb-muted'">
              {{ file?.name ?? t('pixelStitch.sheet.noFile') }}
            </span>
          </div>
        </UFormField>

        <UFormField :label="t('pixelStitch.sheet.columns')" :ui="fieldUi">
          <UInputNumber v-model="columns" :min="1" :increment="countStepperButton" :decrement="countStepperButton" :ui="countStepperUi" class="w-40" />
        </UFormField>

        <UFormField :label="t('pixelStitch.sheet.rows')" :ui="fieldUi">
          <UInputNumber v-model="rows" :min="1" :increment="countStepperButton" :decrement="countStepperButton" :ui="countStepperUi" class="w-40" />
        </UFormField>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-3">
        <UButton :label="t('pixelStitch.sheet.cancel')" color="neutral" variant="outline" @click="open = false" />
        <UButton
          :label="t('pixelStitch.sheet.import')"
          color="primary"
          :disabled="!file"
          @click="confirm"
        />
      </div>
    </template>
  </UModal>
</template>
