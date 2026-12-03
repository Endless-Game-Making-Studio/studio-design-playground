<script setup lang="ts">
import { usePixelStitchContext } from '~/composables/usePixelStitchContext'
import { countStepperButton, countStepperUi } from '~/composables/pixelStitch/countStepper'
import { ONION_FRAMES_MAX, ONION_STRENGTH_MAX, ONION_STRENGTH_MIN } from '~/composables/pixelStitch/onionSettings'

const editor = usePixelStitchContext()
const { t } = useI18n()

const playLabel = computed(() =>
  editor.isPlaying.value ? t('pixelStitch.frames.pause') : t('pixelStitch.frames.play')
)

// Both states share one bar: the same 66px height closed, the same 34px play
// button, the same 16px side padding, and the same hint on the right end. The
// panel only grows a body underneath.
const BAR = 'flex h-[66px] shrink-0 cursor-pointer items-center gap-3 px-4 transition-colors hover:bg-tb-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-tb-focus'
const COUNT = 'text-[13px] tabular-nums text-tb-muted'
const HINT = 'ml-auto flex shrink-0 items-center gap-2 text-[13px] text-tb-muted'

const previousId = useId()
const nextId = useId()
const ONION_SIDES = [
  { key: 'previous', id: previousId, swatch: 'bg-cornflower-500', label: 'pixelStitch.onion.legendPrevious', tooltip: 'pixelStitch.onion.previousTooltip' },
  { key: 'next', id: nextId, swatch: 'bg-teal-500', label: 'pixelStitch.onion.legendNext', tooltip: 'pixelStitch.onion.nextTooltip' }
] as const

function toggle() {
  editor.animationPanelOpen.value = !editor.animationPanelOpen.value
}
</script>

<template>
  <!-- The panel is its own affordance: clicking the bar opens and closes it, so
       there is no separate toggle control to find. -->
  <section
    v-if="!editor.animationPanelOpen.value"
    :class="BAR"
    role="button"
    tabindex="0"
    :aria-expanded="false"
    @click="toggle"
    @keydown.enter.prevent="toggle"
    @keydown.space.prevent="toggle"
  >
    <UTooltip :text="playLabel">
      <UButton
        :icon="editor.isPlaying.value ? 'lucide:pause' : 'lucide:play'"
        color="neutral"
        variant="outline"
        :aria-label="playLabel"
        class="shrink-0"
        @click.stop="editor.isPlaying.value = !editor.isPlaying.value"
      />
    </UTooltip>
    <ThreadbarePanelHeader :title="t('pixelStitch.frames.title')" :level="3" />
    <span :class="COUNT">
      {{ t('pixelStitch.frames.count', editor.frames.value.length) }}
    </span>
    <span :class="HINT">
      <span>{{ t('pixelStitch.frames.openHint') }}</span>
      <Icon name="lucide:chevron-up" class="size-4" />
    </span>
  </section>

  <!-- No fixed height: the bar keeps the 52px it has closed, so opening does
       not move the control the artist just clicked, and the body below it is as
       tall as a frame tile. Pinning a number here is what left the tile's
       thumbnail and its number row 39px apart. -->
  <section v-else class="flex flex-col">
    <div
      :class="BAR"
      role="button"
      tabindex="0"
      :aria-expanded="true"
      @click="toggle"
      @keydown.enter.prevent="toggle"
      @keydown.space.prevent="toggle"
    >
      <UTooltip :text="playLabel">
        <UButton
          :icon="editor.isPlaying.value ? 'lucide:pause' : 'lucide:play'"
          color="neutral"
          variant="outline"
          :aria-label="playLabel"
          class="shrink-0"
          @click.stop="editor.isPlaying.value = !editor.isPlaying.value"
        />
      </UTooltip>
      <ThreadbarePanelHeader :title="t('pixelStitch.frames.title')" :level="3" />
      <span :class="COUNT">
        {{ t('pixelStitch.frames.count', editor.frames.value.length) }}
      </span>
      <span :class="HINT">
        <span>{{ t('pixelStitch.frames.closeHint') }}</span>
        <Icon name="lucide:chevron-down" class="size-4" />
      </span>
    </div>

    <USeparator size="sm" />

    <!-- Three areas, 14px apart. `items-stretch` is what lines their tops and
         bottoms up: the tallest area sets the height (the frame tile, or the
         onion skin rows while they show) and the others take the same. -->
    <div class="flex items-stretch gap-3.5 px-4 py-3">
      <!-- Capped at a frame tile's height: the onion skin rows can make the
           drawer taller, and the preview stays the size Figma 7.2 draws. -->
      <div class="flex max-h-[116px] shrink-0 flex-col gap-1">
        <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-tb-muted">
          {{ t('pixelStitch.preview.title') }}
        </p>
        <PixelStitchAnimationPreview class="grow" />
      </div>

      <USeparator orientation="vertical" />

      <div class="min-w-0 grow"><PixelStitchFrameStrip /></div>

      <USeparator orientation="vertical" />

      <!-- Onion skinning and speed side by side, as Figma 7.1 draws them: the
           onion column grows three rows when it's on, and the speed keeps its
           place at the top instead of being pushed down by them. -->
      <div class="flex shrink-0 items-start gap-3.5">
        <div class="flex w-[247px] flex-col gap-2.5">
          <div class="flex items-center gap-2.5">
            <span class="grow font-jersey text-[18px] leading-none text-tb-ink">{{ t('pixelStitch.onion.title') }}</span>
            <UTooltip :text="t('pixelStitch.onion.tooltip')">
              <USwitch v-model="editor.onionSkin.value" :aria-label="t('pixelStitch.onion.title')" />
            </UTooltip>
          </div>

          <!-- The squares are the key: the same two colours ring the ghosted
               tiles on the strip and tint the ghosts on the board. -->
          <template v-if="editor.onionSkin.value">
            <div v-for="side in ONION_SIDES" :key="side.key" class="flex items-center gap-2">
              <label :for="side.id" class="flex w-[84px] shrink-0 items-center gap-1.5">
                <span class="size-2.5 shrink-0 rounded-[3px]" :class="side.swatch" />
                <span class="font-jersey text-[18px] leading-none text-tb-ink">{{ t(side.label) }}</span>
              </label>
              <UTooltip :text="t(side.tooltip)">
                <UInputNumber
                  :id="side.id"
                  v-model="editor.onionSettings.value[side.key]"
                  :min="0"
                  :max="ONION_FRAMES_MAX"
                  :increment="countStepperButton"
                  :decrement="countStepperButton"
                  :ui="countStepperUi"
                  class="w-[111px]"
                />
              </UTooltip>
            </div>

            <div class="flex h-[34px] items-center gap-2">
              <span class="w-[84px] shrink-0 font-jersey text-[18px] leading-none text-tb-ink">{{ t('pixelStitch.onion.strength') }}</span>
              <UTooltip :text="t('pixelStitch.onion.strengthTooltip')">
                <USlider
                  v-model="editor.onionSettings.value.strength"
                  :min="ONION_STRENGTH_MIN"
                  :max="ONION_STRENGTH_MAX"
                  :step="1"
                  class="w-[120px] shrink-0"
                  :aria-label="t('pixelStitch.onion.strength')"
                />
              </UTooltip>
              <span class="text-[13px] leading-none font-medium tabular-nums text-tb-muted">
                {{ t('pixelStitch.onion.strengthValue', { value: editor.onionSettings.value.strength }) }}
              </span>
            </div>
          </template>
        </div>

        <USeparator orientation="vertical" class="self-stretch" />

        <div class="flex h-[34px] items-center gap-2">
          <span class="font-jersey text-[18px] leading-none text-tb-ink">{{ t('pixelStitch.preview.fps') }}</span>
          <!-- A drag rather than a field, so the speed can be moved while the
               animation runs: the playback timer watches `fps`, so a change
               mid-run retimes it instead of waiting for the next play. -->
          <UTooltip :text="t('pixelStitch.preview.fpsTooltip')">
            <USlider
              v-model="editor.fps.value"
              :min="1"
              :max="30"
              :step="1"
              class="w-[120px] shrink-0"
              :aria-label="t('pixelStitch.preview.fpsTooltip')"
            />
          </UTooltip>
          <span class="text-[13px] leading-none font-medium tabular-nums text-tb-muted">{{ editor.fps.value }}</span>
        </div>
      </div>
    </div>
  </section>
</template>
