<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { usePixelStitch } from '~/composables/usePixelStitch'
import { providePixelStitch } from '~/composables/usePixelStitchContext'
import { usePixelStitchProjectsContext } from '~/composables/usePixelStitchProjects'
import { cloneGrid, emptyGrid } from '~/composables/pixelStitch/project'
import { loadImage, readFileAsDataUrl } from '~/composables/files'
import { openProjectFile, projectFileName, saveProjectFile } from '~/composables/pixelStitch/persistence'
import { usePixelStitchHost } from '~/composables/pixelStitch/host'
import { gifFileType, imageFileType, pngFileType } from '~/composables/pixelStitch/fileTypes'
import { frameToBlob } from '~/composables/pixelStitch/render'
import { exportAsGif } from '~/composables/pixelStitch/gifExport'
import { exportSpriteSheet, importSpriteSheet } from '~/composables/pixelStitch/spriteSheet'
import { MAX_ZOOM, MIN_ZOOM, ZOOM_PRESETS } from '~/composables/pixelStitch/types'
import type { ExportSettings, Frame, PixelGrid } from '~/composables/pixelStitch/types'
import { imageToGrid, noticeOnOpen, offersNewProject, projectFromGrid, projectNameFromFile, singleLayerFrame, takeNoticeOnOpen } from '~/composables/pixelStitch/importSize'

/**
 * One open project: the canvas toolbar, the side panels and the animation
 * panel, around an editor of its own. The page keeps one of these mounted per
 * tab and only shows the active one, so switching tabs keeps each project's
 * undo history, zoom and tool exactly where they were.
 */
const props = defineProps<{
  projectId: string
  active: boolean
}>()

const { t } = useI18n()
const projects = usePixelStitchProjectsContext()
const host = usePixelStitchHost()
const editor = usePixelStitch({
  projectId: props.projectId,
  onSave: data => projects.touch(props.projectId, data)
})
providePixelStitch(editor)

const projectName = computed(() => projects.byId(props.projectId)?.name ?? '')

// A tab that is not in front stops playing: its frames would otherwise keep
// cycling where nobody can see them.
watch(() => props.active, (active) => {
  if (!active) editor.isPlaying.value = false
})

// ─── Zoom ───────────────────────────────────────────────────────────────────

// Minus and plus walk the presets rather than adding a fixed step, so someone
// without a wheel lands on the same round numbers the menu offers.
function stepZoom(direction: 1 | -1) {
  const current = editor.zoom.value
  const next = direction === 1
    ? ZOOM_PRESETS.find(preset => preset > current + 0.001)
    : [...ZOOM_PRESETS].reverse().find(preset => preset < current - 0.001)
  editor.setZoom(next ?? (direction === 1 ? MAX_ZOOM : MIN_ZOOM))
}

// Only an exact match ticks. Rounding a wheel-stopped value to the nearest
// preset would claim the zoom is somewhere it isn't.
const zoomItems = computed<DropdownMenuItem[]>(() => [
  {
    label: t('pixelStitch.canvas.zoomFit'),
    icon: 'lucide:maximize',
    checked: Math.abs(editor.zoom.value - editor.fitZoom.value) < 0.001,
    type: 'checkbox' as const,
    onSelect: () => editor.setZoom(editor.fitZoom.value)
  },
  ...ZOOM_PRESETS.map(preset => ({
    label: `${preset * 100}%`,
    checked: editor.zoom.value === preset,
    type: 'checkbox' as const,
    onSelect: () => editor.setZoom(preset)
  }))
])

// ─── Export / import ────────────────────────────────────────────────────────

// Without settings this writes the frame as drawn, ×1 and transparent.
async function exportPng(settings?: ExportSettings) {
  const frame = editor.currentFrame.value
  if (!frame) return
  const blob = await frameToBlob(frame, editor.canvasSize.value, settings)
  if (!blob) return
  try {
    const saved = await host.saveFile({
      data: blob,
      suggestedName: `pixel-art-frame-${editor.currentFrameIndex.value + 1}.png`,
      types: [pngFileType(t)]
    })
    if (saved) editor.notify('frameExported')
  } catch {
    editor.notify('failedToSaveFile', 'error')
  }
}

// PNG asks for its scale and background first. The choice is the project's
// from the moment Export is pressed, even if the Save window is then
// cancelled: it is what the person picked for this drawing.
const pngWindowOpen = ref(false)

function onExportPng(settings: ExportSettings) {
  editor.rememberExportSettings('png', settings)
  exportPng(settings)
}

const isExporting = ref(false)
const exportProgress = ref(0)

async function exportGif(settings?: ExportSettings) {
  isExporting.value = true
  exportProgress.value = 0
  try {
    const blob = await exportAsGif(
      editor.frames.value,
      editor.canvasSize.value,
      editor.fps.value,
      progress => (exportProgress.value = progress * 100),
      settings
    )
    const saved = await host.saveFile({ data: blob, suggestedName: 'pixel-art-animation.gif', types: [gifFileType(t)] })
    if (saved) editor.notify('gifExported')
  } catch {
    editor.notify('failedToExportGif', 'error')
  } finally {
    isExporting.value = false
    exportProgress.value = 0
  }
}

// A single frame is no animation, so that says so before any window opens.
const gifWindowOpen = ref(false)

function openGifWindow() {
  if (editor.frames.value.length === 1) {
    editor.notify('addMoreFrames', 'error')
    return
  }
  gifWindowOpen.value = true
}

function onExportGif(settings: ExportSettings) {
  editor.rememberExportSettings('gif', settings)
  exportGif(settings)
}

// Imports rasterise the picked image down to the current grid with smoothing
// off, so a photo lands as blocky pixels rather than a blurred average.
async function importImage() {
  try {
    const file = await host.openFile({ types: [imageFileType(t)] })
    if (!file) return
    const image = await loadImage(await readFileAsDataUrl(file.data))
    if (await offerNewProject(file.name, image)) return
    const size = editor.canvasSize.value
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(image, 0, 0, size, size)

    const { data } = ctx.getImageData(0, 0, size, size)
    const grid = emptyGrid(size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const offset = (y * size + x) * 4
        // Half-transparent and below becomes empty: the grid has no alpha
        // channel of its own, so a pixel is either painted or it isn't.
        if (data[offset + 3]! <= 128) continue
        const hex = [data[offset]!, data[offset + 1]!, data[offset + 2]!]
          .map(channel => channel.toString(16).padStart(2, '0'))
          .join('')
        grid[y]![x] = `#${hex}`.toUpperCase()
      }
    }
    editor.setLayerData(grid, true)
    editor.notify('imageImported')
  } catch {
    editor.notify('failedToImport', 'error')
  }
}

// ─── Image of another size ──────────────────────────────────────────────────

const importSizeOpen = ref(false)
// Kept after the window closes so its content doesn't vanish mid-animation.
const importSizeOffer = ref<{ fileName: string, grid: PixelGrid, imageFrame: Frame, boardFrame: Frame } | null>(null)
let settleImportSize: ((handled: boolean) => void) | null = null

// Resolves true when the image is dealt with here (opened as a new project,
// or the window closed without a choice), false to fit it into this board.
function offerNewProject(fileName: string, image: HTMLImageElement): Promise<boolean> {
  const boardSize = editor.canvasSize.value
  if (!offersNewProject(image.width, image.height, boardSize)) return Promise.resolve(false)
  const grid = imageToGrid(image, image.width)
  importSizeOffer.value = {
    fileName,
    grid,
    imageFrame: singleLayerFrame(grid),
    boardFrame: singleLayerFrame(imageToGrid(image, boardSize))
  }
  importSizeOpen.value = true
  return new Promise(resolve => (settleImportSize = resolve))
}

function finishImportSize(handled: boolean) {
  settleImportSize?.(handled)
  settleImportSize = null
}

// The window sets the choice before it closes, so closing only cancels when
// nothing was chosen.
watch(importSizeOpen, (isOpen) => {
  if (!isOpen) finishImportSize(true)
})

function openImageAsProject() {
  const offer = importSizeOffer.value
  if (!offer) return
  const { id } = projects.importProject(projectNameFromFile(offer.fileName), projectFromGrid(cloneGrid(offer.grid)))
  noticeOnOpen(id, t('pixelStitch.importSize.opened', { file: offer.fileName, size: offer.grid.length }))
  finishImportSize(true)
}

onMounted(() => {
  const opened = takeNoticeOnOpen(props.projectId)
  if (opened) editor.showNotice(opened)
})

// ─── Sprite sheets ──────────────────────────────────────────────────────────

const sheetImportOpen = ref(false)
// Like PNG and GIF, the scale and background are the project's once Export is
// pressed. The column count isn't kept.
const sheetExportOpen = ref(false)

async function onExportSheet(columns: number, settings: ExportSettings) {
  editor.rememberExportSettings('sheet', settings)
  try {
    const dataUrl = exportSpriteSheet(editor.frames.value, editor.canvasSize.value, columns, settings)
    const blob = await (await fetch(dataUrl)).blob()
    const saved = await host.saveFile({ data: blob, suggestedName: 'sprite-sheet.png', types: [pngFileType(t)] })
    if (saved) editor.notify('spriteSheetExported')
  } catch {
    editor.notify('failedToExportSpriteSheet', 'error')
  }
}

async function onImportSheet(file: Blob, columns: number, rows: number) {
  try {
    const image = await loadImage(await readFileAsDataUrl(file))
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(image, 0, 0)

    const imported = importSpriteSheet(
      ctx.getImageData(0, 0, image.width, image.height),
      {
        columns,
        rows,
        frameWidth: Math.floor(image.width / columns),
        frameHeight: Math.floor(image.height / rows)
      },
      editor.canvasSize.value
    )
    if (imported.length === 0) return

    editor.frames.value = imported
    editor.currentFrameIndex.value = 0
    editor.currentLayerIndex.value = 0
    editor.resetHistory()
    editor.showNotice(t('pixelStitch.toast.importedFrames', { count: imported.length }))
  } catch {
    editor.notify('failedToImportSpriteSheet', 'error')
  }
}

// ─── Project file ───────────────────────────────────────────────────────────

// A desktop host writes the file itself, so a folder that refuses it (no
// space, no permission) shows up here; the browser's download can't fail.
async function saveAsProjectFile() {
  try {
    if (await saveProjectFile(editor.toProjectData(), projectName.value, t)) editor.notify('projectSaved')
  } catch {
    editor.notify('failedToSaveFile', 'error')
  }
}

// A project file opens as a project of its own, in a new tab: loading it over
// the drawing on screen would throw that drawing away.
async function importProjectFile() {
  let file
  try {
    file = await openProjectFile(t)
  } catch {
    editor.notify('failedToOpenFile', 'error')
    return
  }
  if (!file) return
  projects.importProject(file.name, file.data)
}

// ─── Save & Submit ──────────────────────────────────────────────────────────

const STUDIO_URL = 'https://studio.endlessstudios.com'

// The learner keeps the current frame as a PNG, then lands on Studio to
// submit that file. Always ×1 and
// transparent, whatever the PNG export was last set to, as in the old app.
// A cancelled Save window opens nothing: there would be no file to submit.
async function saveAndSubmit() {
  const frame = editor.currentFrame.value
  if (!frame) return
  const blob = await frameToBlob(frame, editor.canvasSize.value)
  if (!blob) return
  try {
    const saved = await host.saveFile({
      data: blob,
      suggestedName: `pixel-art-frame-${editor.currentFrameIndex.value + 1}.png`,
      types: [pngFileType(t)]
    })
    if (!saved) return
  } catch {
    editor.notify('failedToSaveFile', 'error')
    return
  }
  try {
    await host.openUrl(STUDIO_URL)
    editor.showNotice(t('pixelStitch.submit.notice'))
  } catch {
    editor.showNotice(t('pixelStitch.submit.openFailed'), 'error')
  }
}

type FileItem = DropdownMenuItem & { hint?: string }

const importItems = computed<FileItem[]>(() => [
  { label: t('pixelStitch.files.project'), hint: t('pixelStitch.files.projectImportHint'), icon: 'lucide:folder-open', onSelect: importProjectFile },
  { label: t('pixelStitch.files.image'), hint: t('pixelStitch.files.imageHint'), icon: 'lucide:image-plus', onSelect: importImage },
  { label: t('pixelStitch.files.sheet'), hint: t('pixelStitch.files.sheetImportHint'), icon: 'lucide:grid-2x2-check', onSelect: () => (sheetImportOpen.value = true) }
])

// The project file comes first: that is what someone is looking for when they
// click Save. PNG, GIF and the sheet follow, because they are the same
// gesture — writing a file. Save & Submit sits above them all (Figma 4.2):
// handing the art in is where a learner's work is headed.
const saveItems = computed<FileItem[]>(() => [
  { label: t('pixelStitch.submit.label'), icon: 'lucide:send', onSelect: saveAndSubmit },
  { label: t('pixelStitch.files.project'), hint: projectFileName(projectName.value), icon: 'lucide:save', onSelect: saveAsProjectFile },
  { label: t('pixelStitch.files.png'), hint: t('pixelStitch.files.pngHint'), icon: 'lucide:image-down', onSelect: () => (pngWindowOpen.value = true) },
  { label: t('pixelStitch.files.gif'), hint: t('pixelStitch.files.gifHint'), icon: 'lucide:file-image', onSelect: openGifWindow },
  { label: t('pixelStitch.files.sheet'), hint: t('pixelStitch.files.sheetExportHint'), icon: 'lucide:grid-2x2-plus', onSelect: () => (sheetExportOpen.value = true) }
])

// ─── Keyboard ───────────────────────────────────────────────────────────────

// Bound to the window rather than the canvas: the shortcuts have to work while
// focus sits in a layer-name field or on a toolbar button, which is where it
// usually is between strokes. Every open tab registers one, so each answers
// only while it is the tab in front.
function onKeyDown(event: KeyboardEvent) {
  if (!props.active) return
  const meta = event.ctrlKey || event.metaKey

  if (meta && event.key === 'z' && !event.shiftKey) {
    event.preventDefault()
    editor.undo()
  } else if (meta && (event.key === 'y' || (event.key === 'z' && event.shiftKey))) {
    event.preventDefault()
    editor.redo()
  } else if (event.key === 'Escape') {
    editor.cancelSelection()
    editor.notify('selectionCancelled', 'info')
  } else if (meta && (event.key === 'c' || event.key === 'x')) {
    if (editor.selectionMode.value !== 'selected') return
    event.preventDefault()
    editor.copySelection(event.key === 'x')
  } else if (meta && event.key === 'v') {
    if (!editor.clipboard.value || editor.currentTool.value !== 'select') return
    event.preventDefault()
    editor.beginPaste()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <div class="flex min-h-0 grow flex-col">
    <!-- History on the left, zoom in the middle, what reads or writes a file
         on the right. Equal side columns keep the zoom centred on the screen
         whatever the buttons beside it measure. -->
    <ThreadbarePanel edge="bottom" class="relative z-10 grid h-[63px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2.5 px-4">
      <div class="flex">
        <UFieldGroup>
          <UButton
            :label="t('pixelStitch.toolbar.undo')"
            icon="lucide:undo-2"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="!editor.canUndo.value"
            class="tb:min-w-[86px] tb:justify-center"
            @click="editor.undo()"
          />
          <UButton
            :label="t('pixelStitch.toolbar.redo')"
            icon="lucide:redo-2"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="!editor.canRedo.value"
            class="tb:min-w-[86px] tb:justify-center"
            @click="editor.redo()"
          />
        </UFieldGroup>
      </div>

      <UFieldGroup>
        <UTooltip :text="t('pixelStitch.canvas.zoomOut')">
          <UButton
            icon="lucide:minus"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('pixelStitch.canvas.zoomOut')"
            :disabled="editor.zoom.value <= MIN_ZOOM"
            class="tb:w-6"
            @click="stepZoom(-1)"
          />
        </UTooltip>
        <!-- The middle is a third control, not a label between two: it opens
             the sizes worth going to directly. -->
        <UDropdownMenu :items="zoomItems" :ui="{ content: 'w-[206px]' }">
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            trailing-icon="lucide:chevron-down"
            class="tb:min-w-24 tb:justify-center tb:gap-1 tb:font-sans tb:text-[13px] tb:font-medium tabular-nums"
            :aria-label="t('pixelStitch.canvas.zoomPresets')"
          >
            {{ Math.round(editor.zoom.value * 100) }}%
          </UButton>
        </UDropdownMenu>
        <UTooltip :text="t('pixelStitch.canvas.zoomIn')">
          <UButton
            icon="lucide:plus"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('pixelStitch.canvas.zoomIn')"
            :disabled="editor.zoom.value >= MAX_ZOOM"
            class="tb:w-6"
            @click="stepZoom(1)"
          />
        </UTooltip>
      </UFieldGroup>

      <div class="flex items-center justify-end gap-2.5">
        <!-- Both menus drop from the bar, anchored to the button that opened
             them. Save is the primary one: writing the file is the gesture
             someone came to this end of the bar for. -->
        <!-- Figma 404:7613: the control colour, 32 px rows of Inter 13 with
             the hint on the right, 6 px below the button. -->
        <UDropdownMenu
          :items="importItems"
          :content="{ align: 'end', sideOffset: 6 }"
          :ui="{
            content: 'w-[316px] tb:bg-tb-control',
            group: 'tb:flex tb:flex-col tb:gap-0.5 tb:p-2',
            item: 'tb:h-8 tb:items-center tb:gap-2 tb:px-2 tb:text-[13px]',
            itemLeadingIcon: 'tb:size-4'
          }"
        >
          <UButton
            :label="t('pixelStitch.toolbar.import')"
            icon="lucide:download"
            trailing-icon="lucide:chevron-down"
            color="neutral"
            variant="outline"
            class="h-[34px] gap-1.5 rounded-md px-2.5 text-[13px]"
          />

          <template #item-trailing="{ item }">
            <span class="truncate text-xs text-tb-muted">{{ (item as FileItem).hint }}</span>
          </template>
        </UDropdownMenu>
        <UDropdownMenu
          :items="saveItems"
          :content="{ align: 'end', sideOffset: 6 }"
          :ui="{
            content: 'w-[316px] tb:bg-tb-control',
            group: 'tb:flex tb:flex-col tb:gap-0.5 tb:p-2',
            item: 'tb:h-8 tb:items-center tb:gap-2 tb:px-2 tb:text-[13px]',
            itemLeadingIcon: 'tb:size-4'
          }"
        >
          <UButton
            :label="t('pixelStitch.save')"
            icon="lucide:upload"
            trailing-icon="lucide:chevron-down"
            color="primary"
            class="h-[34px] gap-1.5 rounded-md px-2.5 text-[13px]"
          />

          <template #item-trailing="{ item }">
            <span class="max-w-[160px] truncate text-xs text-tb-muted">{{ (item as FileItem).hint }}</span>
          </template>
        </UDropdownMenu>
      </div>
    </ThreadbarePanel>

    <div class="flex min-h-0 grow">
      <!-- Both side panels are treated alike: the white panel, its divider
           facing the stage, and their content sitting straight on the surface
           rather than in nested cards. -->
      <ThreadbarePanel as="aside" edge="right" class="flex min-h-0 shrink-0 flex-col">
        <PixelStitchToolbar />
      </ThreadbarePanel>

      <!-- The notice line sits under the artboard rather than over it, which
           is why the canvas column is a column. -->
      <ThreadbareStage as="main" class="min-w-0 grow">
        <PixelStitchCanvas />
        <PixelStitchNoticeBar />
      </ThreadbareStage>

      <!-- The colour section keeps its height and the layers take the rest,
           so only the stack scrolls. When the window is too short for both
           (the animation drawer open on a laptop), the column scrolls as one:
           the layers keep room for their header and two rows rather than
           sliding under the drawer. -->
      <ThreadbarePanel as="aside" edge="left" class="flex w-[328px] shrink-0 flex-col overflow-x-hidden overflow-y-auto [scrollbar-width:thin]">
        <div class="shrink-0"><PixelStitchColorPicker /></div>
        <USeparator size="sm" />
        <PixelStitchLayerPanel />
      </ThreadbarePanel>
    </div>

    <ThreadbarePanel as="footer" edge="top" class="shrink-0">
      <PixelStitchAnimationPanel />
    </ThreadbarePanel>

    <PixelStitchExportWindow
      v-model:open="pngWindowOpen"
      :title="t('pixelStitch.export.pngTitle')"
      :width="editor.canvasSize.value"
      :height="editor.canvasSize.value"
      :settings="editor.settingsForExport('png')"
      :frame="editor.currentFrame.value"
      :canvas-size="editor.canvasSize.value"
      @export="onExportPng"
    />

    <PixelStitchExportWindow
      v-model:open="gifWindowOpen"
      :title="t('pixelStitch.export.gifTitle')"
      :width="editor.canvasSize.value"
      :height="editor.canvasSize.value"
      :settings="editor.settingsForExport('gif')"
      :frame="editor.currentFrame.value"
      :canvas-size="editor.canvasSize.value"
      @export="onExportGif"
    >
      <template #readouts>
        <div class="flex flex-col gap-1.5 text-[13px] text-tb-ink">
          <span class="font-medium">{{ t('pixelStitch.export.animation') }}</span>
          <span class="tabular-nums">{{ t('pixelStitch.export.framesAtFps', { count: editor.frames.value.length, fps: editor.fps.value }, editor.frames.value.length) }}</span>
        </div>
      </template>
    </PixelStitchExportWindow>

    <PixelStitchSheetExportWindow
      v-model:open="sheetExportOpen"
      :frames="editor.frames.value"
      :canvas-size="editor.canvasSize.value"
      :settings="editor.settingsForExport('sheet')"
      @export="onExportSheet"
    />

    <PixelStitchImportSizeWindow
      v-if="importSizeOffer"
      v-model:open="importSizeOpen"
      :file-name="importSizeOffer.fileName"
      :image-size="importSizeOffer.grid.length"
      :image-frame="importSizeOffer.imageFrame"
      :board-size="editor.canvasSize.value"
      :board-frame="importSizeOffer.boardFrame"
      @new-project="openImageAsProject"
      @fit="finishImportSize(false)"
    />

    <PixelStitchSpriteSheetModal
      v-model:open="sheetImportOpen"
      :frame-count="editor.frames.value.length"
      @import="onImportSheet"
    />

    <!-- Encoding blocks the main thread frame by frame, so this is a progress
         report rather than something to cancel — hence no close button. -->
    <UModal
      v-model:open="isExporting"
      :title="t('pixelStitch.exportingGif')"
      :close="false"
      :dismissible="false"
    >
      <template #body>
        <div class="flex flex-col gap-3">
          <UProgress v-model="exportProgress" :max="100" />
          <p class="text-center text-sm text-muted tabular-nums">{{ Math.round(exportProgress) }}%</p>
        </div>
      </template>
    </UModal>
  </div>
</template>
