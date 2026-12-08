<script setup lang="ts">
import { ReorderItem, useDragControls } from 'motion-v'
import type { Layer } from '~/composables/patchWorkShop/types'
import { usePatchWorkShopContext } from '~/composables/usePatchWorkShopContext'

const props = defineProps<{
  layer: Layer
  index: number
  count: number
}>()

const emit = defineEmits<{ reorder: [from: number, to: number] }>()

const editor = usePatchWorkShopContext()
const { t } = useI18n()

const controls = useDragControls()

// motion-v takes plain numbers here, not CSS custom properties, so these are
// the design tokens spelled out: `--duration-fast` (0.15s) and the
// `--ease-out-quart` curve from docs/animation.md. A spring would overshoot,
// which the motion rules rule out. The lifted row keeps the look's hard shadow,
// only longer, as Pixel Stitch's does.
const DURATION_FAST = 0.15
const EASE_OUT_QUART = [0.25, 1, 0.5, 1] as const
const LIFT_SHADOW = '0 8px 0 rgba(22, 28, 46, 0.14)'

const selected = computed(() => editor.selectedLayerId.value === props.layer.id)
const opacityOpen = ref(false)

// `defineExpose` doesn't chain, so the grip's own `focusGrip` is re-exposed
// here for LayerPanel to call after a keyboard move.
const gripRef = ref<{ focusGrip: () => void } | null>(null)
defineExpose({ focusGrip: () => gripRef.value?.focusGrip() })

// The row itself has no tabindex — with the grip, lock, eye and delete
// buttons all inside it, a focusable div around them isn't a legal nesting.
// The name is what a keyboard user tabs to instead, same as Pixel Stitch's
// row does for its own name field.
function onNameKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  editor.selectLayer(props.layer.id)
}
</script>

<template>
  <ReorderItem
    :value="layer"
    :drag-listener="false"
    :drag-controls="controls"
    :drag-elastic="0.06"
    :drag-momentum="false"
    :while-drag="{ scale: 1.02, rotate: -0.6, zIndex: 30, boxShadow: LIFT_SHADOW }"
    :transition="{ type: 'tween', ease: EASE_OUT_QUART, duration: DURATION_FAST }"
    :exit="{ opacity: 0, height: 0, marginTop: 0, transition: { ease: EASE_OUT_QUART, duration: DURATION_FAST } }"
    class="relative list-none rounded-[6px]"
  >
    <ThreadbareListRow
      :selected="selected"
      class="cursor-pointer"
      :class="!layer.visible ? 'opacity-45' : ''"
      @click="editor.selectLayer(layer.id)"
    >
      <template #leading>
        <ReorderGrip
          ref="gripRef"
          :tooltip="t('patchworkshop.layers.reorder')"
          :label="t('patchworkshop.layers.reorderLabel', { name: layer.name })"
          :index="index"
          :count="count"
          class="-mx-1 h-8 w-6 rounded-[4px] tb:text-tb-ink tb:hover:bg-tb-hover tb:focus-visible:outline-tb-focus"
          @reorder="(from, to) => emit('reorder', from, to)"
          @click.stop
          @pointerdown="controls.start($event)"
        />
        <img
          :src="layer.imageUrl"
          alt=""
          draggable="false"
          class="size-7 shrink-0 rounded-[4px] border border-tb-divider bg-tb-panel object-contain p-px"
          style="image-rendering: pixelated"
        >
      </template>

      <span
        role="button"
        tabindex="0"
        class="block min-w-0 grow cursor-pointer truncate rounded-[4px] py-1.5 font-jersey text-[20px] leading-none text-tb-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tb-focus"
        :aria-label="t('patchworkshop.layers.selectLabel', { name: layer.name })"
        :aria-pressed="selected"
        @keydown="onNameKeyDown"
      >{{ layer.name }}</span>

      <template #trailing>
        <!-- Only below 100%: a list with no numbers is a list where every layer
             is whole. -->
        <span
          v-if="layer.opacity < 1"
          class="min-w-[34px] shrink-0 rounded-[4px] bg-tb-track px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums text-tb-muted"
        >
          {{ Math.round(layer.opacity * 100) }}%
        </span>

        <!-- The three buttons sit close together and 24 px wide, as in Figma
             6020:313, so a name like "Yellow Window" keeps its room. -->
        <div class="flex shrink-0 items-center">
          <UTooltip :text="layer.locked ? t('patchworkshop.layers.unlock') : t('patchworkshop.layers.lock')">
            <UButton
              :icon="layer.locked ? 'lucide:lock' : 'lucide:lock-open'"
              color="neutral"
              variant="ghost"
              size="xs"
              :aria-pressed="layer.locked"
              :aria-label="layer.locked ? t('patchworkshop.layers.unlockLabel', { name: layer.name }) : t('patchworkshop.layers.lockLabel', { name: layer.name })"
              class="shrink-0 tb:w-6"
              :class="layer.locked ? 'tb:bg-tb-selected tb:hover:bg-tb-selected' : ''"
              :ui="{ leadingIcon: 'tb:size-4' }"
              @click.stop="editor.toggleLayerLocked(layer.id)"
            />
          </UTooltip>

          <UPopover v-model:open="opacityOpen" :content="{ align: 'end', side: 'bottom' }">
            <UTooltip :text="t('patchworkshop.layers.opacity')">
              <UButton
                :icon="layer.visible ? 'lucide:eye' : 'lucide:eye-off'"
                color="neutral"
                variant="ghost"
                size="xs"
                :aria-label="t('patchworkshop.layers.opacityLabel', { name: layer.name })"
                class="shrink-0 tb:w-6"
                :class="opacityOpen ? 'tb:bg-tb-hover' : ''"
                :ui="{ leadingIcon: 'tb:size-4' }"
                @click.stop
              />
            </UTooltip>
            <template #content>
              <div class="flex w-[262px] items-center gap-2.5 px-3 py-2.5" @click.stop>
                <UButton
                  :icon="layer.visible ? 'lucide:eye' : 'lucide:eye-off'"
                  :color="layer.visible ? 'neutral' : 'primary'"
                  :variant="layer.visible ? 'outline' : 'solid'"
                  size="sm"
                  :aria-label="layer.visible ? t('patchworkshop.layers.hide') : t('patchworkshop.layers.show')"
                  :aria-pressed="!layer.visible"
                  class="shrink-0"
                  @click="editor.toggleLayerVisible(layer.id)"
                />
                <USlider
                  :model-value="layer.opacity"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  class="grow"
                  :aria-label="t('patchworkshop.layers.opacity')"
                  @update:model-value="value => editor.setLayerOpacityLive(layer.id, Number(value))"
                  @change="editor.endLayerOpacity()"
                />
                <span class="min-w-[38px] shrink-0 text-right text-[13px] leading-none font-medium tabular-nums text-tb-muted">
                  {{ Math.round(layer.opacity * 100) }}%
                </span>
              </div>
            </template>
          </UPopover>

          <UTooltip :text="t('patchworkshop.layers.delete')">
            <HoldToConfirm
              :label="t('patchworkshop.layers.deleteLabel', { name: layer.name })"
              size="sm"
              @confirm="editor.deleteLayer(layer.id)"
            />
          </UTooltip>
        </div>
      </template>
    </ThreadbareListRow>
  </ReorderItem>
</template>
