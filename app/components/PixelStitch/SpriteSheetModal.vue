<script setup lang="ts">
import type { OpenedFile } from '~/composables/pixelStitch/host'
import { usePixelStitchHost } from '~/composables/pixelStitch/host'
import { imageFileType } from '~/composables/pixelStitch/fileTypes'

const props = defineProps<{
  mode: 'export' | 'import'
  frameCount: number
}>()

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  export: [columns: number]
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

// Figma 404:7677 draws the counts as the zoom stepper's group: −, the value
// and + as parts with the light stitch, ink rules between them, ink icons. The
// input itself is the sewn outline; an input can't take a pseudo-element, so
// the value's stitch is drawn by the root, 33 px in from each side (2 px edge,
// 2 px padding, the 24 px button and the 5 px gap with its rule).
const stepperUi = {
  root: 'tb:stitch tb:[--tb-stitch-color:var(--tb-stitch-light)] tb:before:inset-y-[4px] tb:before:inset-x-[33px] tb:before:z-[1]',
  base: 'tb:px-[33px] tb:tabular-nums',
  decrement: 'tb:ps-[4px] tb:after:absolute tb:after:top-1/2 tb:after:left-[30px] tb:after:h-[15px] tb:after:w-px tb:after:-translate-y-1/2 tb:after:bg-tb-ink',
  increment: 'tb:pe-[4px] tb:before:absolute tb:before:top-1/2 tb:before:-left-[3px] tb:before:h-[15px] tb:before:w-px tb:before:-translate-y-1/2 tb:before:bg-tb-ink'
}
const stepperButton = {
  color: 'neutral' as const,
  variant: 'ghost' as const,
  class: 'tb:h-[26px] tb:w-6 tb:justify-center tb:rounded-[2px] tb:px-0 tb:before:block tb:before:inset-0 tb:[--tb-stitch-color:var(--tb-stitch-light)]'
}

const exportRows = computed(() => Math.ceil(props.frameCount / Math.max(1, columns.value)))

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
  if (props.mode === 'export') emit('export', Math.max(1, columns.value))
  else if (file.value) emit('import', file.value.data, Math.max(1, columns.value), Math.max(1, rows.value))
  open.value = false
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="mode === 'export' ? t('pixelStitch.sheet.exportTitle') : t('pixelStitch.sheet.importTitle')"
    :close="{ color: 'neutral', variant: 'outline' }"
  >
    <template #body>
      <div class="flex flex-col gap-5">
        <UFormField
          v-if="mode === 'import'"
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
          <UInputNumber v-model="columns" :min="1" :increment="stepperButton" :decrement="stepperButton" :ui="stepperUi" class="w-40" />
        </UFormField>

        <UFormField v-if="mode === 'import'" :label="t('pixelStitch.sheet.rows')" :ui="fieldUi">
          <UInputNumber v-model="rows" :min="1" :increment="stepperButton" :decrement="stepperButton" :ui="stepperUi" class="w-40" />
        </UFormField>

        <p v-if="mode === 'export'" class="text-[13px] text-tb-muted">
          {{ t('pixelStitch.sheet.summary', { count: frameCount, columns, rows: exportRows }) }}
        </p>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-3">
        <UButton :label="t('pixelStitch.sheet.cancel')" color="neutral" variant="outline" @click="open = false" />
        <UButton
          :label="mode === 'export' ? t('pixelStitch.sheet.export') : t('pixelStitch.sheet.import')"
          color="primary"
          :disabled="mode === 'import' && !file"
          @click="confirm"
        />
      </div>
    </template>
  </UModal>
</template>
