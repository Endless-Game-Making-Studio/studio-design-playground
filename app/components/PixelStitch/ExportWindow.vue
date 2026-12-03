<script setup lang="ts">
import type { SelectItem } from '@nuxt/ui'
import type { ExportSettings, Frame } from '~/composables/pixelStitch/types'
import { DEFAULT_EXPORT_SETTINGS, EXPORT_SCALES } from '~/composables/pixelStitch/exportSettings'

/**
 * The export window the PNG, GIF and sprite sheet exports share (Figma 1.2,
 * 1.3, 2.1, 1.4, 1.6): a preview, a Scale with each step's size in pixels, a
 * White background switch and the size the file will have. It opens on the
 * settings it is given and only hands back a choice when Export is pressed,
 * so Cancel leaves the remembered settings as they were.
 *
 * Each export adds what is its own through slots: `options` for fields before
 * Scale (a sheet's Columns), `readouts` for figures beside Output size (a
 * GIF's frames and speed, a sheet's grid), `preview` to replace the single
 * frame (a sheet's row of cells).
 */
const props = withDefaults(defineProps<{
  title: string
  /** What the file holds at ×1; a sprite sheet passes its whole grid. */
  width: number
  height: number
  /** The settings it opens on: the project's remembered ones. */
  settings?: ExportSettings
  /** Shown in the default preview. */
  frame?: Frame
  canvasSize?: number
  /**
   * `side` puts the preview beside the options (PNG, GIF); `stacked` puts it
   * above them and lays the fields out in rows (sprite sheet).
   */
  layout?: 'side' | 'stacked'
}>(), {
  settings: () => DEFAULT_EXPORT_SETTINGS,
  frame: undefined,
  canvasSize: 32,
  layout: 'side'
})

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  export: [settings: ExportSettings]
}>()

defineSlots<{
  preview?: (props: ExportSettings) => unknown
  options?: () => unknown
  readouts?: () => unknown
}>()

const { t } = useI18n()

const scale = ref(props.settings.scale)
const whiteBackground = ref(props.settings.whiteBackground)

// Every opening starts from what the project remembers, not from whatever was
// left on the controls by a cancelled visit.
watch(open, (isOpen) => {
  if (!isOpen) return
  scale.value = props.settings.scale
  whiteBackground.value = props.settings.whiteBackground
})

const pixels = (s: number) => t('pixelStitch.export.pixels', { width: props.width * s, height: props.height * s })

type ScaleItem = SelectItem & { value: number, size: string }

const scaleItems = computed<ScaleItem[]>(() => EXPORT_SCALES.map(value => ({
  label: `×${value}`,
  value,
  size: pixels(value)
})))

const current = computed<ExportSettings>(() => ({ scale: scale.value, whiteBackground: whiteBackground.value }))

function confirm() {
  emit('export', current.value)
  open.value = false
}

// Figma's field labels: Inter 13, medium, in ink, 8 px above the field.
const fieldUi = { label: 'text-[13px] font-medium text-tb-ink', container: 'mt-2' }

// The switch's label is a field label here, not a control name, so it takes
// Inter over the theme's Jersey.
const switchUi = { root: 'items-center', wrapper: 'ms-2.5', label: 'tb:font-sans tb:text-[13px] tb:font-medium tb:leading-4' }
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :close="{ color: 'neutral', variant: 'outline' }"
  >
    <template #body>
      <div class="flex gap-6" :class="layout === 'stacked' ? 'flex-col' : 'items-start'">
        <slot name="preview" v-bind="current">
          <PixelStitchExportPreview :frame="frame" :canvas-size="canvasSize" :white-background="whiteBackground" />
        </slot>

        <div class="flex min-w-0 flex-col gap-5">
          <div class="flex" :class="layout === 'stacked' ? 'flex-wrap items-start gap-6' : 'flex-col gap-5'">
            <slot name="options" />

            <UFormField :label="t('pixelStitch.export.scale')" :ui="fieldUi">
              <!-- All nine steps show at once, as in Figma 1.2, rather than
                   scrolling inside a short list. -->
              <USelect
                v-model="scale"
                :items="scaleItems"
                class="w-40"
                :ui="{ content: 'min-w-[232px] max-h-none', item: 'tb:text-[13px]' }"
              >
                <template #item-trailing="{ item }">
                  <span class="ms-auto text-xs text-tb-muted tabular-nums">{{ (item as ScaleItem).size }}</span>
                </template>
              </USelect>
            </UFormField>
          </div>

          <USwitch v-model="whiteBackground" :label="t('pixelStitch.export.whiteBackground')" :ui="switchUi" />

          <!-- Side by side under a sheet's wide preview (Figma 1.6); in the
               narrow column beside a single preview they stack (Figma 1.4). -->
          <div class="flex" :class="layout === 'stacked' ? 'gap-12' : 'flex-col gap-5'">
            <slot v-if="layout === 'stacked'" name="readouts" />
            <div class="flex flex-col gap-1.5 text-[13px] text-tb-ink">
              <span class="font-medium">{{ t('pixelStitch.export.outputSize') }}</span>
              <span class="tabular-nums">{{ pixels(scale) }}</span>
            </div>
            <slot v-if="layout === 'side'" name="readouts" />
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-3">
        <UButton :label="t('pixelStitch.export.cancel')" color="neutral" variant="outline" @click="open = false" />
        <UButton :label="t('pixelStitch.export.export')" color="primary" @click="confirm" />
      </div>
    </template>
  </UModal>
</template>
