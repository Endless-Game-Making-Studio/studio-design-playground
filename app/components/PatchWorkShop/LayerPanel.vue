<script setup lang="ts">
import { AnimatePresence, ReorderGroup } from 'motion-v'
import type { Layer } from '~/composables/patchWorkShop/types'
import { moveInArray } from '~/composables/reorder'
import { usePatchWorkShopContext } from '~/composables/usePatchWorkShopContext'

const editor = usePatchWorkShopContext()
const { t } = useI18n()

// The panel lists topmost first; the underlying array stores bottom-to-top
// (last = drawn on top), so this reverses it both ways.
const topFirst = computed({
  get: () => [...editor.layers.value].reverse(),
  set: (next: Layer[]) => editor.setLayerOrderTopFirst(next)
})

const rowRefs = ref<{ focusGrip: () => void }[]>([])
watch(() => topFirst.value.length, count => (rowRefs.value.length = count))

async function onKeyboardReorder(from: number, to: number) {
  const next = moveInArray(topFirst.value, from, to)
  if (!next) return
  editor.setLayerOrderTopFirst(next)
  await nextTick()
  rowRefs.value[to]?.focusGrip()
}
</script>

<template>
  <section class="flex min-h-0 flex-1 flex-col gap-4 px-3.5 pt-6 pb-3.5">
    <ThreadbarePanelHeader :title="t('patchworkshop.layers.title')" class="shrink-0">
      <template #action>
        <!-- No tooltip here — unlike the icon-only bins elsewhere, this one
             already carries its own label. -->
        <HoldToConfirm
          :label="t('patchworkshop.layers.clearAll')"
          action="clear"
          show-label
          :disabled="editor.layers.value.length === 0"
          @confirm="editor.clearAll()"
        />
      </template>
    </ThreadbarePanelHeader>

    <p v-if="topFirst.length === 0" class="px-1 text-sm text-tb-ink">
      {{ t('patchworkshop.layers.empty') }}
    </p>

    <!-- The list is its own scroller, so motion's auto-scroll finds it when a
         row is dragged to the edge. -->
    <ReorderGroup
      v-else
      v-model:values="topFirst"
      as="ul"
      axis="y"
      class="-mx-1 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto px-1 pt-0.5 pb-[5px]"
    >
      <AnimatePresence>
        <PatchWorkShopLayerRow
          v-for="(layer, index) in topFirst"
          :ref="element => { if (element) rowRefs[index] = element as unknown as { focusGrip: () => void } }"
          :key="layer.id"
          :layer="layer"
          :index="index"
          :count="topFirst.length"
          @reorder="onKeyboardReorder"
        />
      </AnimatePresence>
    </ReorderGroup>
  </section>
</template>
