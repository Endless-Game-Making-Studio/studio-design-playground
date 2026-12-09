<script setup lang="ts">
import type { FraysEndSprite } from '~/composables/patchWorkShop/fraysEnd'
import { FRAYS_END_BACKGROUND, FRAYS_END_HEIGHT, FRAYS_END_WIDTH, MAX_TOWN_ZOOM, MIN_TOWN_ZOOM, PATCHWORKSHOP_ROUTE } from '~/composables/patchWorkShop/fraysEnd'
import { useFraysEnd } from '~/composables/patchWorkShop/useFraysEnd'
import { pngFileType } from '~/composables/patchWorkShop/fileTypes'
import type { Point } from '~/composables/patchWorkShop/types'
import { loadImage } from '~/composables/files'
import { usePixelStitchHost } from '~/composables/pixelStitch/host'

/**
 * Fray's End (Figma 6029:5655): the town map with every house added from the
 * workshop. The bar holds the way back, the zoom, saving the map as an image
 * and, for whoever runs the group, clearing it.
 */
const town = useFraysEnd()
const { t } = useI18n()

const sprites = ref<FraysEndSprite[]>([])
const loaded = ref(false)
const zoom = ref(1)
// Something that went wrong, said in the hint's place until the next action.
const problem = ref<string | null>(null)

const map = useTemplateRef<{ stepZoom: (direction: 1 | -1) => void, reset: () => void }>('map')

let stopWatching: (() => void) | undefined
let unmounted = false

onMounted(async () => {
  try {
    sprites.value = await town.listSprites()
  } catch {
    problem.value = t('patchworkshop.fraysEnd.loadFailed')
  } finally {
    loaded.value = true
  }
  // Other people's houses appear and move while the map is open.
  if (unmounted) return
  stopWatching = town.watchSprites?.((list) => {
    sprites.value = list
  })
})

onBeforeUnmount(() => {
  unmounted = true
  stopWatching?.()
})

const hasMine = computed(() => sprites.value.some(sprite => sprite.mine))

const hint = computed(() => {
  if (problem.value) return problem.value
  if (sprites.value.length === 0) return t('patchworkshop.fraysEnd.hintEmpty')
  return hasMine.value ? t('patchworkshop.fraysEnd.hintMove') : t('patchworkshop.fraysEnd.hintLook')
})

async function move(id: string, position: Point) {
  const sprite = sprites.value.find(candidate => candidate.id === id)
  if (!sprite) return
  const before = sprite.position
  sprite.position = position
  problem.value = null
  try {
    await town.moveSprite(id, position)
  } catch {
    sprite.position = before
    problem.value = t('patchworkshop.fraysEnd.moveFailed')
  }
}

// ─── Save image ─────────────────────────────────────────────────────────────

const saving = ref(false)

/**
 * A house's image, asked for with CORS: the shared town keeps them on another
 * site, and without it the canvas they're drawn on can't be saved.
 */
function loadHouse(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Image failed to load'))
    image.src = src
  })
}

/** The whole map at its own size, houses drawn as they are placed. */
async function renderTown(): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = FRAYS_END_WIDTH
  canvas.height = FRAYS_END_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(await loadImage(FRAYS_END_BACKGROUND), 0, 0)
  const ordered = [...sprites.value.filter(sprite => !sprite.mine), ...sprites.value.filter(sprite => sprite.mine)]
  const images = await Promise.all(ordered.map(sprite => loadHouse(sprite.imageUrl)))
  ordered.forEach((sprite, index) => {
    const image = images[index]!
    ctx.drawImage(image, Math.round(FRAYS_END_WIDTH / 2 + sprite.position.x - image.width / 2), Math.round(FRAYS_END_HEIGHT / 2 + sprite.position.y - image.height / 2))
  })
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Failed to encode PNG')), 'image/png')
  })
}

async function saveImage() {
  if (saving.value) return
  saving.value = true
  problem.value = null
  try {
    await usePixelStitchHost().saveFile({ data: await renderTown(), suggestedName: 'frays-end.png', types: [pngFileType(t)] })
  } catch {
    problem.value = t('patchworkshop.fraysEnd.saveFailed')
  } finally {
    saving.value = false
  }
}

// ─── Clear ──────────────────────────────────────────────────────────────────

const clearOpen = ref(false)
const clearing = ref(false)
const clearError = ref<string | null>(null)

watch(clearOpen, () => {
  clearError.value = null
})

async function clear(code: string) {
  clearing.value = true
  clearError.value = null
  try {
    if (await town.clearSprites(code)) {
      sprites.value = []
      clearOpen.value = false
    } else {
      clearError.value = t('patchworkshop.fraysEnd.clearWrong')
    }
  } catch {
    clearError.value = t('patchworkshop.fraysEnd.clearFailed')
  } finally {
    clearing.value = false
  }
}
</script>

<template>
  <ThreadbareScope class="flex min-h-0 flex-1 flex-col bg-tb-panel">
    <ThreadbareVoidHeader tool-name="PatchWorkShop" />

    <!-- As the editor's bar: the way back and the name on the left, the zoom
         in the middle, what acts on the map on the right. Narrower screens keep
         only the buttons' icons (Back first, below `xl`), so the name and the
         count still fit beside the zoom; the count goes below `lg` and the
         name, on a phone, is left to the page title. -->
    <ThreadbarePanel edge="bottom" class="relative z-10 grid h-[63px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2.5 px-4 max-md:grid-cols-[auto_1fr_auto]">
      <div class="flex min-w-0 items-center gap-3">
        <UButton
          :label="t('patchworkshop.fraysEnd.back')"
          icon="lucide:arrow-left"
          color="neutral"
          variant="outline"
          :to="PATCHWORKSHOP_ROUTE"
          class="h-[34px] shrink-0 gap-1.5 rounded-md px-2.5 text-[13px]"
          :ui="{ label: 'max-xl:sr-only' }"
        />
        <h1 class="shrink-0 font-jersey text-[24px] leading-none max-sm:sr-only">
          {{ t('patchworkshop.fraysEnd.title') }}
        </h1>
        <p v-if="loaded" class="truncate text-xs text-tb-muted tabular-nums max-lg:hidden" data-testid="house-count">
          {{ t('patchworkshop.fraysEnd.count', sprites.length) }}
        </p>
      </div>

      <div class="flex items-center gap-2.5 justify-self-center">
        <UFieldGroup>
          <UTooltip :text="t('patchworkshop.toolbar.zoomOut')">
            <UButton
              icon="lucide:minus"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="t('patchworkshop.toolbar.zoomOut')"
              :disabled="zoom <= MIN_TOWN_ZOOM"
              class="tb:w-6"
              @click="map?.stepZoom(-1)"
            />
          </UTooltip>
          <!-- A readout, not a control; the rule before it is drawn by hand,
               as in the editor's zoom. -->
          <span
            class="relative ml-[5px] flex h-[26px] min-w-[52px] items-center justify-center text-[13px] font-medium tabular-nums after:absolute after:top-1/2 after:-left-[3px] after:h-[15px] after:w-px after:-translate-y-1/2 after:bg-tb-ink md:min-w-[84px]"
            data-testid="town-zoom"
          >
            {{ Math.round(zoom * 100) }}%
          </span>
          <UTooltip :text="t('patchworkshop.toolbar.zoomIn')">
            <UButton
              icon="lucide:plus"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="t('patchworkshop.toolbar.zoomIn')"
              :disabled="zoom >= MAX_TOWN_ZOOM"
              class="tb:w-6"
              @click="map?.stepZoom(1)"
            />
          </UTooltip>
        </UFieldGroup>
        <UTooltip :text="t('patchworkshop.fraysEnd.resetView')">
          <UButton
            icon="lucide:rotate-ccw"
            color="neutral"
            variant="outline"
            size="sm"
            :aria-label="t('patchworkshop.fraysEnd.resetView')"
            @click="map?.reset()"
          />
        </UTooltip>
      </div>

      <div class="flex items-center justify-end gap-2.5">
        <UButton
          v-if="sprites.length > 0"
          :label="t('patchworkshop.fraysEnd.clear')"
          icon="lucide:trash-2"
          color="neutral"
          variant="outline"
          class="h-[34px] gap-1.5 rounded-md px-2.5 text-[13px]"
          :ui="{ label: 'max-lg:sr-only' }"
          @click="clearOpen = true"
        />
        <UButton
          :label="t('patchworkshop.fraysEnd.saveImage')"
          icon="lucide:download"
          color="primary"
          :loading="saving"
          class="h-[34px] gap-1.5 rounded-md px-2.5 text-[13px]"
          :ui="{ label: 'max-lg:sr-only' }"
          @click="saveImage"
        />
      </div>
    </ThreadbarePanel>

    <ThreadbareStage as="main" class="relative">
      <ClientOnly>
        <PatchWorkShopFraysEndMap
          ref="map"
          v-model:zoom="zoom"
          :sprites="sprites"
          @move="move"
        />
      </ClientOnly>
      <p
        class="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-md border-2 border-tb-ink bg-tb-panel px-2.5 py-1 text-xs"
        v-if="loaded"
        :class="problem ? 'text-tb-danger' : 'text-tb-ink'"
        role="status"
        data-testid="town-hint"
      >
        {{ hint }}
      </p>
    </ThreadbareStage>

    <PatchWorkShopCodeWindow
      v-model:open="clearOpen"
      :title="t('patchworkshop.fraysEnd.clearTitle')"
      :description="t('patchworkshop.fraysEnd.clearDescription')"
      :placeholder="t('patchworkshop.fraysEnd.clearPlaceholder')"
      :confirm-label="t('patchworkshop.fraysEnd.clearConfirm')"
      color="error"
      :error="clearError"
      :loading="clearing"
      @input="clearError = null"
      @submit="clear"
    />
  </ThreadbareScope>
</template>
