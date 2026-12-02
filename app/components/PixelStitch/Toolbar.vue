<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { PixelTool } from '~/composables/pixelStitch/types'
import { usePixelStitchContext } from '~/composables/usePixelStitchContext'

const editor = usePixelStitchContext()
const { t } = useI18n()

// Icon-only, one per row, in the order the rail inventory settled on: the five
// drawing tools, the three that transform a layer, clear, and the grid switch
// apart at the bottom.
const TOOLS: { id: PixelTool, icon: string }[] = [
  { id: 'pencil', icon: 'pencil' },
  { id: 'eraser', icon: 'eraser' },
  { id: 'fill', icon: 'fill' },
  { id: 'replace', icon: 'replace' },
  { id: 'select', icon: 'select' }
]

const TRANSFORMS: { key: string, icon: string, run: () => void }[] = [
  { key: 'removeBackground', icon: 'scissors', run: () => editor.removeBackground() },
  { key: 'flipHorizontal', icon: 'flip-horizontal', run: () => editor.flipHorizontal() },
  { key: 'flipVertical', icon: 'flip-vertical', run: () => editor.flipVertical() }
]

const clearItems = computed<DropdownMenuItem[]>(() => [
  { label: t('pixelStitch.toolbar.clearCurrentLayer'), icon: 'lucide:layers', onSelect: () => editor.clearLayer() },
  { label: t('pixelStitch.toolbar.clearAllLayers'), icon: 'lucide:trash-2', onSelect: () => editor.clearAllLayers() }
])

// Only the pencil and eraser paint an area, so the size belongs to those two —
// and to each of them separately, so the eraser remembers hers.
const MIN_BRUSH = 1
const MAX_BRUSH = 8

type SizedTool = 'pencil' | 'eraser'

function isSized(id: PixelTool): id is SizedTool {
  return id === 'pencil' || id === 'eraser'
}

function sizeOf(id: SizedTool) {
  return id === 'eraser' ? editor.eraserSize.value : editor.brushSize.value
}

function resizeBrush(id: SizedTool, delta: number) {
  const next = Math.min(MAX_BRUSH, Math.max(MIN_BRUSH, sizeOf(id) + delta))
  if (id === 'eraser') editor.eraserSize.value = next
  else editor.brushSize.value = next
}

// The size hides on the tool that uses it: a first click picks the tool, a
// second one opens its size. Selecting a tool must never open the popover, or
// reaching for the eraser mid-stroke would land in a menu.
const openSizeFor = ref<SizedTool | null>(null)

function onToolClick(id: PixelTool) {
  if (isSized(id) && editor.currentTool.value === id) {
    openSizeFor.value = id
    return
  }
  editor.currentTool.value = id
}

// The pixel icons are a 16×16 grid shown at 32px (PixelIcon), so every drawn
// pixel is exactly 2 screen pixels. `tb:` so the size beats the theme's.
const RAIL_BUTTON = 'tb:size-12 tb:justify-center tb:p-0'

// The size readout is the middle part of the stepper but not a button: the
// stitch and the ink rule a UFieldGroup gives its buttons, drawn by hand.
const SIZE_VALUE = 'stitch relative ml-[5px] grid h-[26px] w-[45px] place-items-center rounded-[2px] text-[13px] leading-none font-medium tabular-nums text-tb-ink [--tb-stitch-color:var(--tb-stitch-light)] before:inset-0 after:absolute after:top-1/2 after:-left-[3px] after:h-[15px] after:w-px after:-translate-y-1/2 after:bg-tb-ink'
</script>

<template>
  <!-- When the rail is taller than the window it scrolls up and down only. A
       vertical scrollbar in this shrink-to-fit column otherwise brings a
       horizontal one with it, which covered the grid button. -->
  <section class="flex min-h-0 flex-col gap-2 overflow-x-hidden overflow-y-auto p-4 [scrollbar-width:thin]">
    <UPopover
      v-for="tool in TOOLS"
      :key="tool.id"
      :open="openSizeFor === tool.id"
      :content="{ side: 'right', align: 'center', sideOffset: 13 }"
      :ui="{ content: 'tb:rounded-none tb:border-0 tb:bg-transparent tb:shadow-none' }"
      @update:open="value => { if (!value) openSizeFor = null }"
    >
      <UTooltip :text="t(`pixelStitch.tools.${tool.id}Tooltip`)" :content="{ side: 'right' }">
        <UButton
          :aria-label="t(`pixelStitch.tools.${tool.id}`)"
          :color="editor.currentTool.value === tool.id ? 'primary' : 'neutral'"
          :variant="editor.currentTool.value === tool.id ? 'subtle' : 'outline'"
          :class="RAIL_BUTTON"
          @click="onToolClick(tool.id)"
        >
          <PixelStitchPixelIcon :name="tool.icon" />
        </UButton>
      </UTooltip>
      <template v-if="isSized(tool.id)" #content>
        <!-- Just the number between the two buttons. What really shows the size
             is the cursor over the canvas, so a swatch here would be the same
             thing said twice. -->
        <UFieldGroup>
          <UButton
            icon="lucide:minus"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="sizeOf(tool.id) <= MIN_BRUSH"
            :aria-label="t('pixelStitch.toolbar.decreaseSize')"
            class="tb:w-6"
            @click="resizeBrush(tool.id, -1)"
          />
          <span :class="SIZE_VALUE">{{ sizeOf(tool.id) }}x{{ sizeOf(tool.id) }}</span>
          <UButton
            icon="lucide:plus"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="sizeOf(tool.id) >= MAX_BRUSH"
            :aria-label="t('pixelStitch.toolbar.increaseSize')"
            class="tb:w-6"
            @click="resizeBrush(tool.id, 1)"
          />
        </UFieldGroup>
      </template>
    </UPopover>

    <USeparator class="mx-auto w-5" />

    <UTooltip
      v-for="action in TRANSFORMS"
      :key="action.key"
      :text="t(`pixelStitch.toolbar.${action.key}`)"
      :content="{ side: 'right' }"
    >
      <UButton
        color="neutral"
        variant="outline"
        :aria-label="t(`pixelStitch.toolbar.${action.key}`)"
        :class="RAIL_BUTTON"
        @click="action.run()"
      >
        <PixelStitchPixelIcon :name="action.icon" />
      </UButton>
    </UTooltip>

    <USeparator class="mx-auto w-5" />

    <UDropdownMenu :items="clearItems" :content="{ side: 'right', align: 'start' }">
      <UTooltip :text="t('pixelStitch.toolbar.clearOptions')" :content="{ side: 'right' }">
        <UButton
          color="neutral"
          variant="outline"
          :aria-label="t('pixelStitch.toolbar.clearOptions')"
          :class="RAIL_BUTTON"
        >
          <PixelStitchPixelIcon name="trash" />
        </UButton>
      </UTooltip>
    </UDropdownMenu>

    <!-- The grid switch sits apart at the foot of the rail: it changes what
         you see, not what you draw. It never takes the tool tint, which in
         this rail means "this is the tool in your hand"; its icon shows the
         state. -->
    <div class="mt-auto flex flex-col gap-2">
      <USeparator class="mx-auto w-5" />

      <UTooltip :text="t('pixelStitch.toolbar.toggleGrid')" :content="{ side: 'right' }">
        <UButton
          color="neutral"
          variant="outline"
          :aria-label="t('pixelStitch.toolbar.toggleGrid')"
          :aria-pressed="editor.gridVisible.value"
          :class="RAIL_BUTTON"
          @click="editor.gridVisible.value = !editor.gridVisible.value"
        >
          <!-- The icon shows the board as it is now, lines or no lines, and
               hovering previews what the click will do. -->
          <PixelStitchPixelIcon :name="editor.gridVisible.value ? 'grid' : 'grid-off'" />
        </UButton>
      </UTooltip>

    </div>
  </section>
</template>
