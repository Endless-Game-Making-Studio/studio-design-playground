<script setup lang="ts">
import { AnimatePresence, ReorderGroup } from 'motion-v'
import type { Layer } from '~/composables/pixelStitch/types'
import { usePixelStitchContext } from '~/composables/usePixelStitchContext'

const editor = usePixelStitchContext()
const { t } = useI18n()

const layers = computed(() => editor.currentFrame.value?.layers ?? [])

// Another frame, or a project just opened, is a different list rather than
// rows deleted from this one. A fresh list skips the collapse a deleted row
// plays, which would otherwise leave the old rows folding away beside the new.
const listKey = ref(0)
watch(() => toRaw(editor.currentFrame.value), () => listKey.value++)

// ─── Drag to reorder ────────────────────────────────────────────────────────

// `ReorderGroup` from motion-v, which Nuxt UI already runs on. It reports the
// order it has arrived at, continuously, while the pointer moves: the row being
// held stays under the cursor and its neighbours spring out of the way, so the
// list itself is the preview. That leaves nothing for a placeholder slot or a
// landing mark to say — the hand-rolled version needed both, and the two of
// them plus the row read as three stacked cards.
const order = computed({
  get: () => layers.value,
  set: (next: Layer[]) => editor.setLayerOrder(next)
})

// Focus has to survive an arrow-key move, or a run of presses would strand the
// layer after the first one.
const rowRefs = ref<{ focusGrip: () => void }[]>([])

watch(() => layers.value.length, count => (rowRefs.value.length = count))

async function onKeyboardReorder(from: number, to: number) {
  editor.reorderLayer(from, to)
  await nextTick()
  rowRefs.value[to]?.focusGrip()
}
</script>

<template>
  <!-- A column that fills what the colour panel leaves: the header stays put
       and the list takes the rest, so a long stack scrolls on its own instead
       of pushing the panel past the window. No `min-h-0` here: the list's
       floor of two rows is what makes the column scroll instead. -->
  <section class="flex flex-1 flex-col gap-4 px-3.5 pt-6 pb-3.5">
    <ThreadbarePanelHeader :title="t('pixelStitch.layers.title')" class="shrink-0">
      <template #action>
        <UTooltip :text="t('pixelStitch.layers.addTooltip')">
          <UButton
            :label="t('pixelStitch.layers.add')"
            icon="lucide:plus"
            color="neutral"
            size="sm"
            @click="editor.addLayer()"
          />
        </UTooltip>
      </template>
    </ThreadbarePanelHeader>

    <!-- Listed bottom-up, matching the compositing order: the first entry is
         the layer everything else paints over.

         The scroller is the list itself rather than a wrapper around it, so
         motion's auto-scroll finds it when a row is dragged to the edge. It
         doubles as the clip: `ReorderItem` sets its own `dragSnapToOrigin`,
         which overrides any `dragConstraints` box passed in, so a hard pull
         upward would otherwise carry the row clear of the panel and leave it
         floating over the colour picker. The opacity track is unaffected,
         being teleported out of this subtree. Its floor, 103 px, is two
         44 px rows with their gap and padding. -->
    <ReorderGroup
      :key="listKey"
      v-model:values="order"
      as="ul"
      axis="y"
      class="-mx-1 flex min-h-[103px] flex-1 list-none flex-col gap-2 overflow-y-auto px-1 pt-0.5 pb-[5px]"
    >
      <!-- A deleted row collapses out rather than popping: without this the
           hold finishes and the row is simply gone the same frame. -->
      <AnimatePresence>
        <PixelStitchLayerRow
          v-for="(layer, index) in order"
          :ref="element => { if (element) rowRefs[index] = element as unknown as { focusGrip: () => void } }"
          :key="layer.id"
          :layer="layer"
          :index="index"
          :count="order.length"
          @reorder="onKeyboardReorder"
        />
      </AnimatePresence>
    </ReorderGroup>
  </section>
</template>
