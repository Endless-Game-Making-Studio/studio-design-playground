<script setup lang="ts">
import type { DropdownMenuItem, TabsItem } from '@nuxt/ui'
import { usePatchWorkShop } from '~/composables/usePatchWorkShop'
import { providePatchWorkShop } from '~/composables/usePatchWorkShopContext'
import { useFocusOpenedProject, usePatchWorkShopProjectsContext } from '~/composables/usePatchWorkShopProjects'
import { CANVAS_SIZE, MAX_ZOOM, MIN_ZOOM, ZOOM_PRESETS } from '~/composables/patchWorkShop/types'
import { exportCompositionToPng } from '~/composables/patchWorkShop/pngExport'
import { openProjectFileInNewTab, pngFileName, projectFileName, saveProjectFile, toProjectData } from '~/composables/patchWorkShop/persistence'
import { pngFileType } from '~/composables/patchWorkShop/fileTypes'
import { usePixelStitchHost } from '~/composables/pixelStitch/host'
import { providePiecePlacing, usePiecePlacing } from '~/composables/patchWorkShop/piecePlacing'

/**
 * One open project: the action bar, the asset library, the board and the
 * layers, around an editor of its own. The tool keeps one of these mounted per
 * tab and only shows the one in front, so switching tabs keeps each project's
 * undo history, zoom and selection where they were.
 */
const props = defineProps<{
  projectId: string
  active: boolean
}>()

const { t } = useI18n()
const projects = usePatchWorkShopProjectsContext()

const editor = usePatchWorkShop({
  projectId: props.projectId,
  persist: projects.persist,
  onSave: data => projects.touch(props.projectId, data)
})
providePatchWorkShop(editor)

// A piece dragged out of the bottom sheet lands on the board, so the sheet
// gets out of the way once the piece is down.
const placing = usePiecePlacing(editor.zoom, { onPlaced: () => { mobilePanelOpen.value = false } })
providePiecePlacing(placing)
onBeforeUnmount(placing.cancel)

// The project list and the open tabs are saved apart from this project; when
// storage refuses them, the tab in front says so on its notice line.
watch(projects.listSaveFailures, () => {
  if (props.active) editor.saveFailed()
})

// ─── Zoom ───────────────────────────────────────────────────────────────────

// Minus and plus walk the presets rather than adding a fixed step, so someone
// without a wheel lands on the same round numbers every time.
function stepZoom(direction: 1 | -1) {
  const current = editor.zoom.value
  const next = direction === 1
    ? ZOOM_PRESETS.find(preset => preset > current + 0.001)
    : [...ZOOM_PRESETS].reverse().find(preset => preset < current - 0.001)
  editor.setZoom(next ?? (direction === 1 ? MAX_ZOOM : MIN_ZOOM))
}

// ─── Files ──────────────────────────────────────────────────────────────────

const projectName = computed(() => projects.byId(props.projectId)?.name ?? '')
const focusOpened = useFocusOpenedProject()

const PNG_SCALES = [1, 2, 4, 8]

const exporting = ref(false)

// A desktop host writes the file itself, so a folder that refuses it shows up
// here; the browser's download can't fail.
async function exportPng(scale: number) {
  if (editor.layers.value.length === 0 || exporting.value) return
  exporting.value = true
  try {
    const blob = await exportCompositionToPng(editor.layers.value, scale)
    await usePixelStitchHost().saveFile({ data: blob, suggestedName: pngFileName(projectName.value), types: [pngFileType(t)] })
  } catch {
    editor.notify('failedToSaveFile', 'error')
  } finally {
    exporting.value = false
  }
}

async function saveAsProjectFile() {
  try {
    if (await saveProjectFile(toProjectData(editor.layers.value), projectName.value, t)) editor.notify('projectSaved')
  } catch {
    editor.notify('failedToSaveFile', 'error')
  }
}

async function openFile() {
  const result = await openProjectFileInNewTab(projects, t)
  if (result === 'failed') editor.notify('failedToOpenFile', 'error')
  else if (result === 'opened') focusOpened()
}

type SaveItem = DropdownMenuItem & { hint?: string }

// Figma 6041:6080: the project file comes first, named as it will be saved.
function projectItem(): SaveItem {
  return {
    label: t('patchworkshop.files.project'),
    hint: projectFileName(projectName.value),
    icon: 'lucide:folder',
    onSelect: saveAsProjectFile
  }
}

// Each scale says what it gives, so nobody has to work out 256 × 4. Picking
// one exports straight away: there is nothing left to choose.
function pngItems(): SaveItem[] {
  const empty = editor.layers.value.length === 0
  return [
    { label: t('patchworkshop.toolbar.pngImage'), type: 'label' },
    ...PNG_SCALES.map(scale => ({
      label: `${scale}×`,
      hint: t('patchworkshop.toolbar.pngSize', { width: CANVAS_SIZE * scale, height: CANVAS_SIZE * scale }),
      icon: 'lucide:image-down',
      disabled: empty,
      onSelect: () => exportPng(scale)
    }))
  ]
}

// The action bar has no room for Add to Fray's End on a phone, so there it
// sits at the end of this menu instead (hidden from `md` up, where the bar
// shows the button).
const addToTown = useTemplateRef<{ start: () => void }>('addToTown')

function townItems(): SaveItem[] {
  if (editor.layers.value.length === 0) return []
  return [
    { type: 'separator', class: 'md:hidden' },
    { label: t('patchworkshop.fraysEnd.add'), icon: 'lucide:map-pin', class: 'md:hidden', onSelect: () => addToTown.value?.start() }
  ]
}

const saveItems = computed<SaveItem[]>(() => [
  projectItem(),
  ...pngItems(),
  ...townItems()
])

// ─── Keyboard ───────────────────────────────────────────────────────────────

// Bound to the window so the shortcuts work regardless of where focus happens
// to sit, but any field that owns arrow keys and Ctrl/Cmd+C/V for its own text
// editing (the asset search box, a layer rename) has to opt out first. Every
// open tab registers one, so each answers only while it is the tab in front.
function onKeyDown(event: KeyboardEvent) {
  if (!props.active) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, [contenteditable]')) return
  // A control that already owns arrow keys for itself — the opacity slider,
  // the reorder grip — calls preventDefault() when it handles one. Once it
  // has, this page-wide layer defers instead of also nudging the layer on
  // top of whatever the focused control just did.
  if (event.defaultPrevented) return

  const meta = event.ctrlKey || event.metaKey
  const selectedId = editor.selectedLayerId.value
  // Shift held turns `key` into 'Z', not 'z' — compare lowercased so
  // Ctrl/Cmd+Shift+Z actually matches the redo branch below.
  const key = event.key.toLowerCase()

  if (meta && key === 'z' && !event.shiftKey) {
    event.preventDefault()
    editor.undo()
  } else if (meta && (key === 'y' || (key === 'z' && event.shiftKey))) {
    event.preventDefault()
    editor.redo()
  } else if (meta && key === 'c') {
    event.preventDefault()
    editor.copySelected()
  } else if (meta && key === 'v') {
    event.preventDefault()
    editor.paste()
  } else if (selectedId && event.key.startsWith('Arrow')) {
    event.preventDefault()
    const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    editor.nudgeLayer(selectedId, dx, dy)
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))

// ─── Focus ──────────────────────────────────────────────────────────────────

const root = useTemplateRef<HTMLElement>('root')
const mobileAssetsButton = useTemplateRef<{ $el: HTMLElement }>('mobileAssetsButton')

/**
 * Where focus goes when this project has just been created: the asset search,
 * since picking a piece is what comes next, or the button that opens the
 * library where the panels are folded into a sheet.
 */
function focusEditor() {
  const search = root.value?.querySelector<HTMLInputElement>('aside input')
  if (search && search.getClientRects().length > 0) search.focus()
  else mobileAssetsButton.value?.$el.focus()
}

defineExpose({ projectId: props.projectId, focusEditor })

// ─── Mobile panels ──────────────────────────────────────────────────────────

// Below `lg` the two desktop asides collapse into one bottom sheet, tabbed
// between the same two panels rather than duplicating them.
const mobilePanelOpen = ref(false)
const mobileTab = ref<'assets' | 'layers'>('assets')

function openMobilePanel(tab: 'assets' | 'layers') {
  mobileTab.value = tab
  mobilePanelOpen.value = true
}

const mobileTabItems = computed<TabsItem[]>(() => [
  { label: t('patchworkshop.library.title'), value: 'assets' },
  { label: t('patchworkshop.layers.title'), value: 'layers' }
])
</script>

<template>
  <div ref="root" class="flex min-h-0 grow flex-col">
    <!-- History on the left, zoom in the middle, what writes a file on the
         right. Equal side columns keep the zoom centred on the screen
         whatever the buttons beside it measure. On a phone the buttons keep
         only their icons (the labels stay as their names), so Open and Save
         fit in 390 px; Add to Fray's End moves into the Save menu there. -->
    <ThreadbarePanel edge="bottom" class="relative z-10 grid h-[63px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2.5 px-4">
      <div class="flex">
        <UFieldGroup>
          <UButton
            :label="t('patchworkshop.toolbar.undo')"
            icon="lucide:undo-2"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="!editor.canUndo.value"
            class="tb:justify-center md:tb:min-w-[86px]"
            :ui="{ label: 'max-md:sr-only' }"
            @click="editor.undo()"
          />
          <UButton
            :label="t('patchworkshop.toolbar.redo')"
            icon="lucide:redo-2"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="!editor.canRedo.value"
            class="tb:justify-center md:tb:min-w-[86px]"
            :ui="{ label: 'max-md:sr-only' }"
            @click="editor.redo()"
          />
        </UFieldGroup>
      </div>

      <UFieldGroup>
        <UTooltip :text="t('patchworkshop.toolbar.zoomOut')">
          <UButton
            icon="lucide:minus"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('patchworkshop.toolbar.zoomOut')"
            :disabled="editor.zoom.value <= MIN_ZOOM"
            class="tb:w-6"
            @click="stepZoom(-1)"
          />
        </UTooltip>
        <!-- A readout, not a control: there is no preset menu here. The rule
             before it is drawn by hand, as the group draws one before each of
             its buttons. -->
        <span
          class="relative ml-[5px] flex h-[26px] min-w-[52px] items-center md:min-w-[84px] justify-center text-[13px] font-medium tabular-nums after:absolute after:top-1/2 after:-left-[3px] after:h-[15px] after:w-px after:-translate-y-1/2 after:bg-tb-ink"
          data-testid="zoom-readout"
        >
          {{ Math.round(editor.zoom.value * 100) }}%
        </span>
        <UTooltip :text="t('patchworkshop.toolbar.zoomIn')">
          <UButton
            icon="lucide:plus"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('patchworkshop.toolbar.zoomIn')"
            :disabled="editor.zoom.value >= MAX_ZOOM"
            class="tb:w-6"
            @click="stepZoom(1)"
          />
        </UTooltip>
      </UFieldGroup>

      <div class="flex items-center justify-end gap-2.5">
        <PatchWorkShopAddToFraysEnd ref="addToTown" />
        <!-- A project file always opens in a new tab, so Open needs no menu. -->
        <UButton
          :label="t('patchworkshop.files.open')"
          icon="lucide:folder"
          color="neutral"
          variant="outline"
          class="h-[34px] gap-1.5 rounded-md px-2.5 text-[13px]"
          :ui="{ label: 'max-md:sr-only' }"
          @click="openFile"
        />
        <!-- Figma 6041:6080: 32 px rows of Inter 13 with the size on the
             right, 6 px below the button, as Pixel Stitch's Save menu. -->
        <UDropdownMenu
          :items="saveItems"
          :content="{ align: 'end', sideOffset: 6 }"
          :ui="{
            content: 'w-[316px] tb:bg-tb-control',
            group: 'tb:flex tb:flex-col tb:gap-0.5 tb:p-2',
            label: 'tb:px-2 tb:pt-1.5 tb:pb-1 tb:font-sans tb:text-[11px] tb:font-semibold tb:uppercase tb:tracking-[0.04em] tb:text-tb-muted',
            item: 'tb:h-8 tb:items-center tb:gap-2 tb:px-2 tb:text-[13px]',
            itemLeadingIcon: 'tb:size-4'
          }"
        >
          <UButton
            :label="t('patchworkshop.toolbar.save')"
            icon="lucide:upload"
            trailing-icon="lucide:chevron-down"
            color="primary"
            :loading="exporting"
            class="h-[34px] gap-1.5 rounded-md px-2.5 text-[13px]"
            :ui="{ label: 'max-md:sr-only' }"
          />

          <template #item-trailing="{ item }">
            <span class="max-w-[180px] truncate text-xs text-tb-muted tabular-nums">{{ (item as SaveItem).hint }}</span>
          </template>
        </UDropdownMenu>
      </div>
    </ThreadbarePanel>

    <div class="flex min-h-0 grow">
      <ThreadbarePanel as="aside" edge="right" class="hidden w-[264px] shrink-0 flex-col overflow-hidden lg:flex">
        <PatchWorkShopAssetLibrary />
      </ThreadbarePanel>

      <!-- The notice line sits under the board rather than over it, as in
           Pixel Stitch. -->
      <ThreadbareStage as="main" class="min-w-0 grow">
        <PatchWorkShopCanvas />
        <PatchWorkShopNoticeBar :notice="editor.notice.value" />
      </ThreadbareStage>

      <ThreadbarePanel as="aside" edge="left" class="hidden w-[328px] shrink-0 flex-col overflow-hidden lg:flex">
        <PatchWorkShopLayerPanel />
      </ThreadbarePanel>
    </div>

    <!-- Below `lg` the two desktop asides collapse into this bar, each
         button opening the same panel content in a bottom sheet instead of
         permanently claiming screen width the canvas needs: at 768 the two
         panels would leave the board a 160 px strip. -->
    <ThreadbarePanel edge="top" class="flex h-14 shrink-0 items-center gap-2 px-3 lg:hidden">
      <UButton
        ref="mobileAssetsButton"
        :label="t('patchworkshop.library.title')"
        icon="lucide:layout-grid"
        color="neutral"
        variant="outline"
        class="grow justify-center"
        @click="openMobilePanel('assets')"
      />
      <UButton
        :label="t('patchworkshop.layers.title')"
        icon="lucide:layers"
        color="neutral"
        variant="outline"
        class="grow justify-center"
        @click="openMobilePanel('layers')"
      />
    </ThreadbarePanel>

    <!-- See-through while a piece is carried out of it, so the board it
         covers can take the piece. -->
    <UDrawer
      v-model:open="mobilePanelOpen"
      :ui="{
        overlay: placing.carried.value ? 'opacity-0' : '',
        content: `h-[70dvh] max-h-[70dvh] ${placing.carried.value ? 'opacity-0' : ''}`,
        container: 'h-full p-0 gap-0 overflow-hidden'
      }"
    >
      <template #content>
        <div class="flex h-full flex-col overflow-hidden">
          <div class="shrink-0 border-b border-default p-3">
            <UTabs v-model="mobileTab" :items="mobileTabItems" :content="false" class="w-full" />
          </div>
          <div class="min-h-0 flex-1 overflow-hidden">
            <PatchWorkShopAssetLibrary v-if="mobileTab === 'assets'" />
            <PatchWorkShopLayerPanel v-else />
          </div>
        </div>
      </template>
    </UDrawer>
  </div>
</template>
