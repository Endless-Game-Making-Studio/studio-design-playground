<script setup lang="ts">
import { findPart, libraryParts, searchLibrary } from '~/composables/patchWorkShop/library'
import type { LibraryAsset } from '~/composables/patchWorkShop/types'
import { usePatchWorkShopContext } from '~/composables/usePatchWorkShopContext'

const editor = usePatchWorkShopContext()
const { t } = useI18n()

const query = ref('')
// Kept while searching, so clearing the search goes back into the part the
// builder had open.
const openPartName = ref<string | null>(null)

const searching = computed(() => query.value.trim() !== '')
const searchGroups = computed(() => searchLibrary(query.value))
const openPart = computed(() => findPart(openPartName.value))

const scroller = useTemplateRef<HTMLElement>('scroller')
const view = computed(() => searching.value ? 'search' : (openPart.value?.name ?? 'parts'))

// ─── Sliding between levels ─────────────────────────────────────────────────

// Opening a part pushes it in from the right and going back reverses that, so
// the two levels read as side by side. Search results swap in place: they
// follow every typed letter, and a slide per keystroke would only get in the
// way. Set before the render that swaps the views, so the leaving one takes
// the right exit.
type Slide = 'forward' | 'back' | null
const slide = ref<Slide>(null)

watch(view, (next, previous) => {
  if (scroller.value) scroller.value.scrollTop = 0
  if (next === 'search' || previous === 'search') slide.value = null
  else slide.value = next === 'parts' ? 'back' : 'forward'
})

// docs/animation.md: --duration-base and the ease-out-quint curve. Only under
// motion-safe, so with reduced motion the views swap at once; the leaving one
// is hidden straight away there instead of sharing the cell for a frame.
const SLIDE_ACTIVE = 'motion-safe:transition-transform motion-safe:duration-(--duration-base) motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]'
const slideClasses = computed(() => {
  const forward = slide.value === 'forward'
  return {
    enterActiveClass: SLIDE_ACTIVE,
    enterFromClass: forward ? 'motion-safe:translate-x-full' : 'motion-safe:-translate-x-full',
    leaveActiveClass: `${SLIDE_ACTIVE} motion-reduce:hidden`,
    leaveToClass: forward ? 'motion-safe:-translate-x-full' : 'motion-safe:translate-x-full'
  }
})

// The view on its way out can't take clicks or focus, and isn't read out.
function onBeforeLeave(element: Element) {
  (element as HTMLElement).inert = true
}

// Read out politely as the search changes, since the results replace the
// grid without moving focus out of the search box.
const resultCount = computed(() => {
  const groups = searchGroups.value
  const pieces = groups.reduce((total, group) => total + group.pieces.length, 0)
  return t('patchworkshop.library.searchResults', {
    pieces: t('patchworkshop.library.pieces', pieces),
    parts: t('patchworkshop.library.parts', groups.length)
  })
})

// ─── Moving between levels ──────────────────────────────────────────────────

// The control that was pressed goes away with its level, so focus moves to
// the way back after opening a part, and to the part's card after going back.
const breadcrumb = useTemplateRef<{ focus: () => void }>('breadcrumb')
const partCards = new Map<string, HTMLElement>()

function setPartCard(name: string, element: unknown) {
  const el = (element as { $el?: HTMLElement } | null)?.$el ?? element
  if (el instanceof HTMLElement) partCards.set(name, el)
  else partCards.delete(name)
}

async function enterPart(name: string) {
  openPartName.value = name
  await nextTick()
  breadcrumb.value?.focus()
}

async function leavePart() {
  const name = openPartName.value
  openPartName.value = null
  await nextTick()
  if (name) partCards.get(name)?.focus()
}

// ─── Placing an asset ───────────────────────────────────────────────────────

const draggingId = ref<string | null>(null)

// The drag image is the art at the size it will land at on the board, centred
// on the pointer, since the drop point becomes the layer's centre. Drawn on a
// canvas so the pixels stay crisp at any zoom.
function setDragPreview(event: DragEvent, art: HTMLImageElement) {
  if (!event.dataTransfer || !art.complete || art.naturalWidth === 0) return
  const width = art.naturalWidth * editor.zoom.value
  const height = art.naturalHeight * editor.zoom.value
  const ratio = window.devicePixelRatio || 1

  const preview = document.createElement('canvas')
  preview.width = Math.round(width * ratio)
  preview.height = Math.round(height * ratio)
  const ctx = preview.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(art, 0, 0, preview.width, preview.height)

  // The browser snapshots the element when setDragImage is called, and only
  // what is rendered: off screen, then removed once the drag has started.
  Object.assign(preview.style, { position: 'fixed', top: '-10000px', left: '-10000px', width: `${width}px`, height: `${height}px` })
  document.body.appendChild(preview)
  event.dataTransfer.setDragImage(preview, width / 2, height / 2)
  setTimeout(() => preview.remove())
}

function onDragStart(event: DragEvent, asset: LibraryAsset) {
  event.dataTransfer?.setData('application/json', JSON.stringify(asset))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
  const art = (event.currentTarget as HTMLElement).querySelector('img')
  if (art) setDragPreview(event, art)
  draggingId.value = asset.id
}

function onDragEnd() {
  draggingId.value = null
}
</script>

<template>
  <section class="flex h-full flex-col overflow-hidden" :aria-label="t('patchworkshop.library.title')">
    <div class="flex shrink-0 flex-col gap-3 px-4 pt-4">
      <UInput
        v-model="query"
        icon="lucide:search"
        class="w-full"
        :placeholder="t('patchworkshop.library.searchPlaceholder')"
        :aria-label="t('patchworkshop.library.searchPlaceholder')"
      />
      <PatchWorkShopLibraryBreadcrumb
        v-if="!searching && openPart"
        ref="breadcrumb"
        :part="openPart.name"
        :count="openPart.count"
        @back="leavePart"
      />
    </div>

    <div ref="scroller" class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-3 pb-4">
      <!-- Always there, so a screen reader hears each search's outcome: the
           count only to the ear, "no match" on screen as well. -->
      <div role="status">
        <p v-if="searching && searchGroups.length === 0" class="text-[13px] text-tb-muted">
          {{ t('patchworkshop.library.noResults') }}
        </p>
        <span v-else-if="searching" class="sr-only">{{ resultCount }}</span>
      </div>

      <!-- One grid cell holds both views while they slide, so neither jumps
           and the panel keeps its height. -->
      <div class="grid">
        <Transition
          v-bind="slideClasses"
          :css="slide !== null"
          @before-leave="onBeforeLeave"
        >
          <div v-if="searching" key="search" data-testid="library-view" class="col-start-1 row-start-1 flex flex-col gap-5">
            <PatchWorkShopStyleSection
              v-for="group in searchGroups"
              :key="group.part"
              :label="group.part"
              :count="group.pieces.length"
            >
              <PatchWorkShopAssetTile
                v-for="asset in group.pieces"
                :key="asset.id"
                :asset="asset"
                :pressed="draggingId === asset.id"
                @click="editor.addLayer(asset)"
                @dragstart="onDragStart($event, asset)"
                @dragend="onDragEnd"
              />
            </PatchWorkShopStyleSection>
          </div>

          <div v-else-if="openPart" :key="openPart.name" data-testid="library-view" class="col-start-1 row-start-1 flex flex-col gap-5">
            <PatchWorkShopStyleSection
              v-for="style in openPart.styles"
              :key="style.id"
              :label="style.label"
            >
              <PatchWorkShopAssetTile
                v-for="asset in style.pieces"
                :key="asset.id"
                :asset="asset"
                :pressed="draggingId === asset.id"
                @click="editor.addLayer(asset)"
                @dragstart="onDragStart($event, asset)"
                @dragend="onDragEnd"
              />
            </PatchWorkShopStyleSection>
          </div>

          <div v-else key="parts" data-testid="library-view" class="col-start-1 row-start-1 flex flex-col gap-2">
            <p class="text-xs font-medium text-tb-muted">
              {{ t('patchworkshop.library.pickPart') }}
            </p>
            <div class="grid grid-cols-2 gap-2">
              <PatchWorkShopPartCard
                v-for="part in libraryParts"
                :key="part.name"
                :ref="element => setPartCard(part.name, element)"
                :part="part"
                @click="enterPart(part.name)"
              />
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>
