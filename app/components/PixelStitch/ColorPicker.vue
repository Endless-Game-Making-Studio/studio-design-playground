<script setup lang="ts">
import { LOOM_COLOURWAYS, parseHex, tones } from '~/composables/pixelStitch/color'
import { usePixelStitchContext } from '~/composables/usePixelStitchContext'

const editor = usePixelStitchContext()
const { t } = useI18n()

const ramps = LOOM_COLOURWAYS.map(tones)
const toneNames = computed(() => [
  t('pixelStitch.color.toneHighlight'),
  t('pixelStitch.color.toneColour'),
  t('pixelStitch.color.toneShade1'),
  t('pixelStitch.color.toneShade2')
])

const isCurrent = (color: string | null) => color?.toUpperCase() === editor.currentColor.value.toUpperCase()

// ─── Hex code ───────────────────────────────────────────────────────────────

// The field keeps its own text: half a code is not a colour, so the colour
// only changes once the code is whole, and leaving the field shows the current
// colour's code again.
const hexDraft = ref(editor.currentColor.value)
watch(editor.currentColor, value => (hexDraft.value = value))

function typeHex(value: string | number) {
  hexDraft.value = String(value)
  const hex = parseHex(hexDraft.value)
  if (hex) editor.currentColor.value = hex
}

// Text that isn't a whole code yet is marked as wrong, so typing a mistake
// isn't silent; the colour itself stays the last whole code.
const hexInvalid = computed(() => !parseHex(hexDraft.value))

function showCurrentHex() {
  hexDraft.value = editor.currentColor.value
}

// ─── Kept colours ───────────────────────────────────────────────────────────

// Only the current-colour square starts a drag the squares accept, so a file
// or a run of text dragged across the panel doesn't light them up.
const draggedColor = ref<string | null>(null)
const dropSlot = ref<number | null>(null)

function onDragStart(event: DragEvent) {
  draggedColor.value = editor.currentColor.value
  if (!event.dataTransfer) return
  event.dataTransfer.effectAllowed = 'copy'
  // WebKit only starts a drag that carries data.
  event.dataTransfer.setData('text/plain', editor.currentColor.value)
}

function onDragEnd() {
  draggedColor.value = null
  dropSlot.value = null
}

function onDragOver(event: DragEvent, slot: number) {
  if (!draggedColor.value) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  dropSlot.value = slot
}

function onDragLeave(slot: number) {
  if (dropSlot.value === slot) dropSlot.value = null
}

function onDrop(slot: number) {
  if (draggedColor.value) editor.keepColor(slot, draggedColor.value)
  onDragEnd()
}

// A tap does on a tablet what a drag does with a mouse: an empty square keeps
// the colour in hand. A filled one gives its colour back, unless Shift is held
// or a finger stays down: those keep the colour in hand there instead, so a
// full row of squares can change without a drag.
const LONG_PRESS_MS = 500
let pressTimer: ReturnType<typeof setTimeout> | undefined
let longPressed = false

function keepHere(slot: number) {
  editor.keepColor(slot, editor.currentColor.value)
}

function onSquareClick(event: MouseEvent, slot: number, color: string | null) {
  if (longPressed) {
    longPressed = false
    return
  }
  if (color && !event.shiftKey) editor.currentColor.value = color
  else keepHere(slot)
}

function onSquarePointerDown(event: PointerEvent, slot: number) {
  cancelPress()
  longPressed = false
  if (event.pointerType === 'mouse') return
  pressTimer = setTimeout(() => {
    longPressed = true
    keepHere(slot)
  }, LONG_PRESS_MS)
}

function cancelPress() {
  clearTimeout(pressTimer)
}

onBeforeUnmount(cancelPress)

const replaceHintId = useId()

// The ten squares are one Tab stop, like the palette: the square holding the
// colour in hand, or wherever Left and Right last went.
const keptRowRef = ref<HTMLElement | null>(null)
const selectedSquare = computed(() => editor.keptColors.value.findIndex(isCurrent))
const activeSquare = ref(Math.max(0, selectedSquare.value))
watch(selectedSquare, (slot) => {
  if (slot !== -1) activeSquare.value = slot
})

function onSquareKeydown(event: KeyboardEvent, slot: number) {
  // The board takes a held Space for panning on the window; stopping it here
  // lets Space press the square like any button.
  if (event.code === 'Space') return event.stopPropagation()
  if (event.key === 'Enter' && event.shiftKey) {
    event.preventDefault()
    return keepHere(slot)
  }
  const last = editor.keptColors.value.length - 1
  const targets: Record<string, number> = {
    ArrowLeft: Math.max(0, slot - 1),
    ArrowRight: Math.min(last, slot + 1),
    Home: 0,
    End: last
  }
  const next = targets[event.key]
  if (next === undefined) return
  event.preventDefault()
  activeSquare.value = next
  keptRowRef.value?.querySelectorAll<HTMLElement>('button')[next]?.focus()
}

// ─── Brush opacity ──────────────────────────────────────────────────────────

// USlider names its thumb, the part a screen reader lands on, "Thumb" and
// takes no prop for it, so the name is set on the element once it exists and
// again when the language changes.
const opacitySlider = ref<{ $el?: Element } | null>(null)
watchEffect(() => {
  opacitySlider.value?.$el?.querySelector('[role="slider"]')?.setAttribute('aria-label', t('pixelStitch.opacity.slider'))
})

// ─── Eyedropper ─────────────────────────────────────────────────────────────

const eyedropperActive = computed(() => editor.currentTool.value === 'eyedropper')

// Toggling back rather than leaving the tool stuck: the eyedropper is a
// one-shot borrow from whatever was in hand, so a second click gives the pencil
// back instead of stranding someone on a tool that only samples.
function toggleEyedropper() {
  editor.currentTool.value = eyedropperActive.value ? 'pencil' : 'eyedropper'
}
</script>

<template>
  <section class="flex flex-col gap-4 p-4">
    <ThreadbarePanelHeader :title="t('pixelStitch.color.title')">
      <template #action>
        <div class="flex items-center gap-2">
          <UTooltip :text="t('pixelStitch.color.dragToSave')">
            <ThreadbareSwatch
              as="div"
              role="img"
              draggable="true"
              :color="editor.currentColor.value"
              :alpha="editor.brushOpacity.value / 100"
              :aria-label="t('pixelStitch.color.current', { color: editor.currentColor.value })"
              class="cursor-grab active:cursor-grabbing"
              @dragstart="onDragStart"
              @dragend="onDragEnd"
            />
          </UTooltip>
          <UTooltip :text="t('pixelStitch.color.hexTooltip')">
            <UInput
              :model-value="hexDraft"
              :aria-label="t('pixelStitch.color.hex')"
              :maxlength="7"
              :aria-invalid="hexInvalid || undefined"
              spellcheck="false"
              autocomplete="off"
              class="w-[92px]"
              :ui="{ base: ['tb:px-2 tb:text-center', hexInvalid && 'tb:border-error tb:outline-error'] }"
              @update:model-value="typeHex"
              @blur="showCurrentHex"
              @keydown.enter="showCurrentHex"
            />
          </UTooltip>
        </div>
      </template>
    </ThreadbarePanelHeader>

    <PixelStitchColorField v-model="editor.currentColor.value">
      <template #leading>
        <UTooltip :text="t('pixelStitch.tools.eyedropperTooltip')">
          <UButton
            icon="lucide:pipette"
            :color="eyedropperActive ? 'primary' : 'neutral'"
            variant="outline"
            square
            :aria-label="t('pixelStitch.tools.eyedropper')"
            :aria-pressed="eyedropperActive"
            @click="toggleEyedropper"
          />
        </UTooltip>
      </template>
    </PixelStitchColorField>

    <!-- The brush's opacity, under the hue it goes with. The number reads in
         Inter like every readout in the tool. -->
    <div class="flex h-[34px] items-center gap-2">
      <span class="font-jersey text-[18px] leading-none text-tb-ink">{{ t('pixelStitch.opacity.label') }}</span>
      <UTooltip :text="t('pixelStitch.opacity.tooltip')">
        <USlider
          ref="opacitySlider"
          v-model="editor.brushOpacity.value"
          :min="0"
          :max="100"
          :step="1"
          class="grow"
          :aria-label="t('pixelStitch.opacity.slider')"
        />
      </UTooltip>
      <span data-testid="brush-opacity-value" class="min-w-[34px] shrink-0 text-right text-[13px] leading-none tabular-nums text-tb-muted">{{ editor.brushOpacity.value }}%</span>
    </div>

    <ThreadbarePalette
      :ramps="ramps"
      :tone-names="toneNames"
      :selected="editor.currentColor.value"
      :label="t('pixelStitch.color.palette')"
      @select="color => (editor.currentColor.value = color)"
    />

    <div ref="keptRowRef" role="toolbar" :aria-label="t('pixelStitch.color.kept')" class="flex justify-between gap-0.5">
      <UTooltip
        v-for="(color, slot) in editor.keptColors.value"
        :key="slot"
        :text="color ? t('pixelStitch.color.swatchTooltip', { color }) : t('pixelStitch.color.emptyTooltip')"
      >
        <ThreadbareSwatch
          :color="color"
          :selected="isCurrent(color)"
          :drop-target="dropSlot === slot"
          :aria-label="color ?? t('pixelStitch.color.emptySquare')"
          :aria-describedby="color ? replaceHintId : undefined"
          :tabindex="slot === activeSquare ? 0 : -1"
          class="touch-manipulation select-none [-webkit-touch-callout:none]"
          @focus="activeSquare = slot"
          @keydown="onSquareKeydown($event, slot)"
          @click="onSquareClick($event, slot, color)"
          @pointerdown="onSquarePointerDown($event, slot)"
          @pointerup="cancelPress"
          @pointercancel="cancelPress"
          @pointerleave="cancelPress"
          @dragover="onDragOver($event, slot)"
          @dragleave="onDragLeave(slot)"
          @drop.prevent="onDrop(slot)"
        />
      </UTooltip>
      <span :id="replaceHintId" class="sr-only">{{ t('pixelStitch.color.replaceHint') }}</span>
    </div>
  </section>
</template>
