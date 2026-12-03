<script setup lang="ts">
import type { ExportSettings, Frame } from '~/composables/pixelStitch/types'
import { DEFAULT_EXPORT_SETTINGS } from '~/composables/pixelStitch/exportSettings'
import { countStepperButton, countStepperUi } from '~/composables/pixelStitch/countStepper'

/**
 * Save → Sprite sheet (Figma 1.6): the shared export window, stacked, with
 * the frames laid out as the sheet will hold them, Columns before Scale, and
 * the grid beside the output size. The size it reports is the whole sheet's.
 */
const props = withDefaults(defineProps<{
  frames: Frame[]
  canvasSize: number
  /** The project's remembered scale and background. */
  settings?: ExportSettings
}>(), {
  settings: () => DEFAULT_EXPORT_SETTINGS
})

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  export: [columns: number, settings: ExportSettings]
}>()

const { t } = useI18n()

// Not remembered: the project file has no place for it, so every visit starts
// from the old app's four.
const columns = ref(4)
watch(open, (isOpen) => {
  if (isOpen) columns.value = 4
})

const columnCount = computed(() => Math.max(1, columns.value || 1))
const rows = computed(() => Math.ceil(props.frames.length / columnCount.value))

// Figma's cells are 120 px, three to the 460 px body. More columns shrink
// them to fit, down to a size where the drawing still reads; past that the
// row scrolls.
const BODY_WIDTH = 460
const cell = computed(() => Math.min(120, Math.max(24, Math.floor((BODY_WIDTH - 2) / columnCount.value))))
// The empty cells after the last frame are on the sheet too, so they show.
const cells = computed(() => Array.from({ length: columnCount.value * rows.value }, (_, index) => props.frames[index]))

// Figma's field labels: Inter 13, medium, in ink, 8 px above the field.
const fieldUi = { label: 'text-[13px] font-medium text-tb-ink', container: 'mt-2' }
</script>

<template>
  <PixelStitchExportWindow
    v-model:open="open"
    :title="t('pixelStitch.export.sheetTitle')"
    :width="canvasSize * columnCount"
    :height="canvasSize * rows"
    :settings="settings"
    :canvas-size="canvasSize"
    layout="stacked"
    @export="choice => emit('export', columnCount, choice)"
  >
    <template #preview="{ whiteBackground }">
      <div
        class="grid max-h-[242px] max-w-full self-start overflow-auto rounded-[4px] border border-tb-divider bg-tb-panel [scrollbar-width:thin]"
        :style="{ gridTemplateColumns: `repeat(${columnCount}, ${cell}px)` }"
      >
        <PixelStitchExportPreview
          v-for="(frame, index) in cells"
          :key="index"
          :frame="frame"
          :canvas-size="canvasSize"
          :white-background="whiteBackground"
          :size="cell"
          :framed="false"
        />
      </div>
    </template>

    <template #options>
      <UFormField :label="t('pixelStitch.sheet.columns')" :ui="fieldUi">
        <UInputNumber v-model="columns" :min="1" :increment="countStepperButton" :decrement="countStepperButton" :ui="countStepperUi" class="w-40" />
      </UFormField>
    </template>

    <template #readouts>
      <div class="flex flex-col gap-1.5 text-[13px] text-tb-ink">
        <span class="font-medium">{{ t('pixelStitch.export.grid') }}</span>
        <span class="tabular-nums">{{ t('pixelStitch.export.gridSize', { columns: columnCount, rows }) }}</span>
      </div>
    </template>
  </PixelStitchExportWindow>
</template>
