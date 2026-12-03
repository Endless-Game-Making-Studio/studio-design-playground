import type {
  ExportKind,
  ExportSettings,
  Frame,
  Layer,
  OnionSettings,
  PixelGrid,
  PixelTool,
  Point,
  ProjectData,
  Selection,
  SelectionMode
} from '~/composables/pixelStitch/types'
import { MAX_HISTORY_STEPS, MAX_ZOOM, MIN_ZOOM } from '~/composables/pixelStitch/types'
import {
  cloneGrid,
  createFrame,
  createLayer,
  emptyGrid,
  isHexColor
} from '~/composables/pixelStitch/project'
import { normalizeFrames, parsePixel } from '~/composables/pixelStitch/pixel'
import { KEPT_COLOR_COUNT } from '~/composables/pixelStitch/color'
import { cleanExportSettings, exportSettingsFor } from '~/composables/pixelStitch/exportSettings'
import { cleanOnionSettings, DEFAULT_ONION_SETTINGS, isDefaultOnionSettings } from '~/composables/pixelStitch/onionSettings'
import {
  loadKeptColors,
  loadProject,
  onProjectSaveFailed,
  onSaveEverything,
  saveFailedNotice,
  saveKeptColors,
  saveProject
} from '~/composables/pixelStitch/persistence'
import type { ProjectData as SavedProject } from '~/composables/pixelStitch/types'

// Frames and layers are named by the objects themselves, never by position: a
// delete or a reorder moves positions, so an index kept from before it would
// send a later Undo to whichever layer slid into that place. The objects need
// no id of their own, which keeps the project file exactly as it was.
interface Cursor {
  frame: Frame | undefined
  layer: Layer | undefined
}

// Named so Undo and Redo can say what they took back or put again.
type LayerAction = 'addLayer' | 'deleteLayer' | 'moveLayer'
type FrameAction = 'addFrame' | 'deleteFrame' | 'duplicateFrame' | 'moveFrame'

type HistoryChange =
  | { kind: 'pixels', layer: Layer, before: PixelGrid, after: PixelGrid }
  | { kind: 'layers', action: LayerAction, frame: Frame, before: Layer[], after: Layer[] }
  | { kind: 'frames', action: FrameAction, before: Frame[], after: Frame[] }

type HistoryEntry = HistoryChange & { cursorBefore: Cursor, cursorAfter: Cursor }

/**
 * All of one project's editor state and the operations that mutate it. Each
 * open tab owns one instance and hands slices of it to the panels, mirroring
 * the original's single-container-component shape — every tool acts on the same
 * frame/layer cursor, so splitting the state per panel would just mean threading
 * it back together.
 */
export interface PixelStitchOptions {
  /**
   * The project this editor restores on mount and autosaves to. Without one
   * nothing is read or written — that is Storybook, where a story seeding its
   * own artwork would otherwise overwrite a real project.
   */
  projectId?: string
  /** Called after each autosave lands, with what was written. */
  onSave?: (data: SavedProject) => void
}

export function usePixelStitch(options: PixelStitchOptions = {}) {
  const { projectId, onSave } = options
  const persist = !!projectId
  const { t } = useI18n()

  // ─── Notices ──────────────────────────────────────────────────────────────

  /**
   * The editor's own notice line, shown along the foot of the canvas area
   * rather than as a toast. A toast for every layer added and colour saved is
   * a lot of stacked cards over the drawing for events the artist just caused;
   * one discreet line that replaces itself says the same thing without taking
   * the screen.
   */
  const notice = ref<{ id: number, text: string, color: 'success' | 'error' | 'info' } | null>(null)
  let noticeTimer: ReturnType<typeof setTimeout> | null = null
  let noticeSerial = 0

  // Long enough to read, short enough that the line is usually empty. Errors
  // stay longer: they are the ones worth catching up on.
  const NOTICE_MS = 2600
  const NOTICE_ERROR_MS = 5000

  function showNotice(text: string, color: 'success' | 'error' | 'info' = 'success') {
    if (noticeTimer) clearTimeout(noticeTimer)
    notice.value = { id: ++noticeSerial, text, color }
    noticeTimer = setTimeout(() => {
      notice.value = null
      noticeTimer = null
    }, color === 'error' ? NOTICE_ERROR_MS : NOTICE_MS)
  }

  function notify(key: string, color: 'success' | 'error' | 'info' = 'success', params: Record<string, string> = {}) {
    showNotice(t(`pixelStitch.toast.${key}`, params), color)
  }

  onBeforeUnmount(() => {
    if (noticeTimer) clearTimeout(noticeTimer)
  })

  // ─── Document state ───────────────────────────────────────────────────────

  const canvasSize = ref(32)
  const frames = ref<Frame[]>([createFrame(32, 1)])
  const currentFrameIndex = ref(0)
  const currentLayerIndex = ref(0)
  const fps = ref(8)
  // Empty until a window is used: a project nobody exported from saves
  // exactly the fields it always had.
  const exportSettings = ref<ProjectData['exportSettings']>(undefined)

  const currentFrame = computed(() => frames.value[currentFrameIndex.value])
  const currentLayer = computed(() => currentFrame.value?.layers[currentLayerIndex.value])

  // ─── Tool state ───────────────────────────────────────────────────────────

  const currentColor = ref('#FF00FF')
  // The brush's, not the colour's: the code stays solid and the palette and
  // kept colours never carry it. A whole percent, 0–100. Not saved: a new
  // session starts painting solid.
  const brushOpacity = ref(100)
  const currentTool = ref<PixelTool>('pencil')
  const brushSize = ref(1)
  const eraserSize = ref(1)
  const gridVisible = ref(true)
  const zoom = ref(1)

  // Measured by the canvas, which is the only part that knows how big its
  // scroll area is; the zoom control in the top bar reads it for its
  // fit-to-window preset.
  const fitZoom = ref(1)

  function setZoom(value: number) {
    zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
  }
  // Kept colours belong to the artist, not to a drawing: one set for every
  // project, never written into a project file. Shared state rather than a
  // per-editor ref, so a colour kept in one tab is already there in the next.
  const keptColors = useState<(string | null)[]>('pixel-stitch-kept-colors', () => Array(KEPT_COLOR_COUNT).fill(null))
  const keptColorsLoaded = useState('pixel-stitch-kept-colors-loaded', () => false)

  const isPlaying = ref(false)

  // Whether the animation panel along the bottom is open. It lives here rather
  // than in the panel because the page's own bottom padding has to clear it.
  const animationPanelOpen = ref(false)

  // Playback lives with the state rather than inside the preview component:
  // play stays available while the panel is closed and the preview is not
  // mounted. It advances the shared frame cursor, so the canvas and the strip
  // follow along — nothing here is a separate player.
  let playbackTimer: ReturnType<typeof setInterval> | null = null

  function stopPlayback() {
    if (playbackTimer) clearInterval(playbackTimer)
    playbackTimer = null
  }

  watch(
    [isPlaying, fps, () => frames.value.length],
    ([playing, rate, frameCount]) => {
      stopPlayback()
      if (!playing || frameCount < 2) return
      // Re-created whenever fps changes, which is what lets the drag retime a
      // running animation instead of waiting for the next play.
      playbackTimer = setInterval(() => {
        currentFrameIndex.value = (currentFrameIndex.value + 1) % frames.value.length
      }, 1000 / rate)
    },
    { immediate: true }
  )

  onBeforeUnmount(stopPlayback)

  // On or off is a view choice, like the grid, and isn't saved. How far the
  // ghosts reach and how strong they are belongs to the drawing, so it is.
  const onionSkin = ref(false)
  const onionSettings = ref<OnionSettings>({ ...DEFAULT_ONION_SETTINGS })

  const selection = ref<Selection | null>(null)
  const clipboard = ref<PixelGrid | null>(null)
  const pastePreview = ref<Point | null>(null)
  const selectionMode = ref<SelectionMode>(null)

  // ─── History ──────────────────────────────────────────────────────────────

  // Shallow: entries hold the live frame and layer objects, and a deep ref
  // would hand back copies wrapped in proxies of their own.
  const history = shallowRef<HistoryEntry[]>([])
  const historyIndex = ref(-1)
  const canUndo = computed(() => historyIndex.value >= 0)
  const canRedo = computed(() => historyIndex.value < history.value.length - 1)

  function cursor(): Cursor {
    return { frame: currentFrame.value, layer: currentLayer.value }
  }

  function record(change: HistoryChange, cursorBefore: Cursor) {
    const trimmed = history.value.slice(0, historyIndex.value + 1)
    trimmed.push({ ...change, cursorBefore, cursorAfter: cursor() })
    history.value = trimmed.slice(-MAX_HISTORY_STEPS)
    historyIndex.value = history.value.length - 1
  }

  function recordLayers(frame: Frame, action: LayerAction, change: () => void) {
    settleLayerOrder()
    const before = [...frame.layers]
    const cursorBefore = cursor()
    change()
    record({ kind: 'layers', action, frame, before, after: [...frame.layers] }, cursorBefore)
  }

  function recordFrames(action: FrameAction, change: () => void) {
    settleLayerOrder()
    const before = [...frames.value]
    const cursorBefore = cursor()
    change()
    record({ kind: 'frames', action, before, after: [...frames.value] }, cursorBefore)
  }

  function resetHistory() {
    cancelLayerOrder()
    strokeStart = new WeakMap()
    history.value = []
    historyIndex.value = -1
  }

  function restoreCursor(target: Cursor) {
    const frameIndex = frames.value.findIndex(frame => toRaw(frame) === toRaw(target.frame))
    if (frameIndex === -1) return
    currentFrameIndex.value = frameIndex
    const layerIndex = frames.value[frameIndex]!.layers.findIndex(layer => toRaw(layer) === toRaw(target.layer))
    currentLayerIndex.value = Math.max(layerIndex, 0)
  }

  function applyHistoryEntry(entry: HistoryEntry, side: 'before' | 'after') {
    if (entry.kind === 'pixels') entry.layer.data = cloneGrid(entry[side])
    else if (entry.kind === 'layers') entry.frame.layers = [...entry[side]]
    else frames.value = [...entry[side]]
    restoreCursor(side === 'before' ? entry.cursorBefore : entry.cursorAfter)
    // A drawing step shows itself on the board; a layer or frame coming and
    // going is easy to miss, and a screen reader hears nothing at all.
    if (entry.kind !== 'pixels') {
      notify(side === 'before' ? 'undid' : 'redid', 'success', { action: t(`pixelStitch.history.${entry.action}`) })
    }
  }

  function undo() {
    settleLayerOrder()
    if (!canUndo.value) return
    applyHistoryEntry(history.value[historyIndex.value]!, 'before')
    historyIndex.value -= 1
  }

  function redo() {
    settleLayerOrder()
    if (!canRedo.value) return
    historyIndex.value += 1
    applyHistoryEntry(history.value[historyIndex.value]!, 'after')
  }

  // ─── Drawing ──────────────────────────────────────────────────────────────

  // The grid each layer held when its gesture started, so the step can go back
  // to it: by the time the pointer comes up the layer already shows the end.
  let strokeStart = new WeakMap<Layer, PixelGrid>()

  // The single write path for pixel data. `commit` marks the end of a gesture:
  // a drag paints continuously but only lands one undo step, when the pointer
  // comes up.
  function setLayerData(data: PixelGrid, commit = false) {
    const layer = currentLayer.value
    if (!layer) return
    if (!strokeStart.has(toRaw(layer))) strokeStart.set(toRaw(layer), cloneGrid(layer.data))
    layer.data = data
    if (commit) commitCurrentLayer()
  }

  function commitCurrentLayer() {
    settleLayerOrder()
    const layer = currentLayer.value
    if (!layer) return
    const before = strokeStart.get(toRaw(layer))
    strokeStart.delete(toRaw(layer))
    if (!before || sameGrid(before, layer.data)) return
    record({ kind: 'pixels', layer, before, after: cloneGrid(layer.data) }, cursor())
  }

  function sameGrid(a: PixelGrid, b: PixelGrid) {
    return a.length === b.length
      && a.every((row, y) => row.length === b[y]!.length && row.every((color, x) => color === b[y]![x]))
  }

  // ─── Layers ───────────────────────────────────────────────────────────────

  function addLayer() {
    const frame = currentFrame.value
    if (!frame) return

    // Names count up from the highest "Layer N" already in the stack, so
    // deleting the middle of a list does not hand the next layer a number that
    // is already taken. The id is separate and only has to be unique.
    const highestNumber = frame.layers.reduce((highest, layer) => {
      const match = /^Layer (\d+)$/.exec(layer.name)
      return match ? Math.max(highest, Number(match[1])) : highest
    }, frame.layers.length)
    const nextId = frame.layers.reduce((highest, layer) => Math.max(highest, layer.id), 0) + 1

    recordLayers(frame, 'addLayer', () => {
      frame.layers.push(createLayer(canvasSize.value, nextId, `Layer ${highestNumber + 1}`))
      currentLayerIndex.value = frame.layers.length - 1
    })
    notify('layerAdded')
  }

  function deleteLayer(index: number) {
    const frame = currentFrame.value
    if (!frame) return
    if (frame.layers.length === 1) {
      notify('cannotDeleteLastLayer', 'error')
      return
    }
    recordLayers(frame, 'deleteLayer', () => {
      frame.layers.splice(index, 1)
      currentLayerIndex.value = Math.min(currentLayerIndex.value, frame.layers.length - 1)
    })
    notify('layerDeleted')
  }

  // What a layer was at before it was hidden. Deliberately not part of the
  // project: 45% coming back as 45% is a convenience within a session, not a
  // second piece of state a saved file has to agree about.
  const opacityBeforeHiding = new Map<number, number>()

  function toggleLayerHidden(index: number) {
    const layer = currentFrame.value?.layers[index]
    if (!layer) return
    if (layer.opacity > 0) {
      opacityBeforeHiding.set(layer.id, layer.opacity)
      layer.opacity = 0
      return
    }
    layer.opacity = opacityBeforeHiding.get(layer.id) ?? 1
  }

  function setLayerOpacity(index: number, opacity: number) {
    const layer = currentFrame.value?.layers[index]
    if (layer) layer.opacity = opacity
  }

  function renameLayer(index: number, name: string) {
    const layer = currentFrame.value?.layers[index]
    if (layer) layer.name = name
  }

  // Absolute rather than a one-step nudge: the arrow keys on the grip know the
  // position they want to land on.
  function reorderLayer(from: number, to: number) {
    const frame = currentFrame.value
    if (!frame || from === to || to < 0 || to >= frame.layers.length) return
    recordLayers(frame, 'moveLayer', () => {
      const [moved] = frame.layers.splice(from, 1)
      frame.layers.splice(to, 0, moved!)
      currentLayerIndex.value = to
    })
  }

  // A drag reports every order it passes through, so the step lands when the
  // row is let go, from the order the drag started on, rather than after a
  // pause in the reports: a hand that rests mid-drag would split one drag into
  // several steps. Anything else that records, and Undo and Redo, settles a waiting drag
  // first so it is never lost or recorded out of turn.
  let pendingOrder: {
    frame: Frame
    before: Layer[]
    cursorBefore: Cursor
  } | null = null

  function cancelLayerOrder() {
    pendingOrder = null
  }

  function settleLayerOrder() {
    const pending = pendingOrder
    if (!pending) return
    cancelLayerOrder()
    const after = [...pending.frame.layers]
    if (after.every((layer, index) => toRaw(layer) === toRaw(pending.before[index]))) return
    record({ kind: 'layers', action: 'moveLayer', frame: pending.frame, before: pending.before, after }, pending.cursorBefore)
  }

  onBeforeUnmount(cancelLayerOrder)

  // The drag reports the order it arrived at rather than a pair of indices, and
  // it reports it continuously while the pointer moves. Selection follows the
  // layer itself, not its old position, so the row someone is holding stays the
  // selected one as it travels.
  function setLayerOrder(next: Layer[]) {
    const frame = currentFrame.value
    if (!frame) return

    // A reorder is a permutation and nothing else. The drag reports the order
    // its own layout measurements know about, and a row added moments earlier
    // may not have been measured yet — taking that array at face value dropped
    // the unmeasured layer from the project.
    const ids = new Set(frame.layers.map(layer => layer.id))
    const isPermutation = next.length === ids.size && next.every(layer => ids.has(layer.id))
    if (!isPermutation) return

    if (pendingOrder && toRaw(pendingOrder.frame) !== toRaw(frame)) settleLayerOrder()
    pendingOrder ??= { frame, before: [...frame.layers], cursorBefore: cursor() }

    const selected = frame.layers[currentLayerIndex.value]
    frame.layers = next
    const found = selected ? next.findIndex(layer => layer.id === selected.id) : -1
    if (found !== -1) currentLayerIndex.value = found
  }

  function clearLayer() {
    setLayerData(emptyGrid(canvasSize.value), true)
    notify('layerCleared')
  }

  // Undo only brings back the layer that was selected: a history entry names a
  // single frame and layer, so a change spanning the whole stack can't be
  // recorded as one step. Inherited from the original, and the reason this is
  // offered as a separate menu item rather than as the default clear.
  function clearAllLayers() {
    const frame = currentFrame.value
    if (!frame) return
    const current = currentLayer.value
    for (const layer of frame.layers) {
      if (layer !== current) layer.data = emptyGrid(canvasSize.value)
    }
    setLayerData(emptyGrid(canvasSize.value), true)
    notify('allLayersCleared')
  }

  // ─── Frames ───────────────────────────────────────────────────────────────

  function addFrame() {
    recordFrames('addFrame', () => {
      frames.value.push(createFrame(canvasSize.value, Date.now()))
      currentFrameIndex.value = frames.value.length - 1
      currentLayerIndex.value = 0
    })
    notify('frameAdded')
  }

  function deleteFrame(index: number) {
    if (frames.value.length === 1) {
      notify('cannotDeleteLastFrame', 'error')
      return
    }
    recordFrames('deleteFrame', () => {
      frames.value.splice(index, 1)
      currentFrameIndex.value = Math.min(currentFrameIndex.value, frames.value.length - 1)
      currentLayerIndex.value = 0
    })
    notify('frameDeleted')
  }

  function duplicateFrame(index: number) {
    const source = frames.value[index]
    if (!source) return
    recordFrames('duplicateFrame', () => {
      frames.value.splice(index + 1, 0, {
        id: Date.now(),
        layers: source.layers.map((layer, offset) => ({
          ...layer,
          id: Date.now() + offset,
          data: cloneGrid(layer.data)
        }))
      })
      currentFrameIndex.value = index + 1
    })
    notify('frameDuplicated')
  }

  function reorderFrames(from: number, to: number) {
    if (from === to || !frames.value[from] || !frames.value[to]) return
    recordFrames('moveFrame', () => {
      const [moved] = frames.value.splice(from, 1)
      frames.value.splice(to, 0, moved!)
      // Follow whichever frame the artist was editing rather than the index.
      if (currentFrameIndex.value === from) currentFrameIndex.value = to
      else if (from < currentFrameIndex.value && to >= currentFrameIndex.value) currentFrameIndex.value -= 1
      else if (from > currentFrameIndex.value && to <= currentFrameIndex.value) currentFrameIndex.value += 1
    })
  }

  function selectFrame(index: number) {
    currentFrameIndex.value = index
    currentLayerIndex.value = 0
  }

  // ─── Canvas transforms ────────────────────────────────────────────────────

  function flipHorizontal() {
    const layer = currentLayer.value
    if (!layer) return
    setLayerData(layer.data.map(row => [...row].reverse()), true)
    notify('flippedHorizontal')
  }

  function flipVertical() {
    const layer = currentLayer.value
    if (!layer) return
    setLayerData([...layer.data].reverse().map(row => [...row]), true)
    notify('flippedVertical')
  }

  // Removes whichever color dominates the layer's border, plus anything close
  // enough to it to be an anti-aliased edge of the same background — an
  // imported PNG rarely has one exact background value.
  const BACKGROUND_TOLERANCE = 48

  function removeBackground() {
    const layer = currentLayer.value
    if (!layer) return
    const size = canvasSize.value
    const counts: Record<string, number> = {}
    const tally = (color?: string) => {
      if (!color) return
      const key = color.toUpperCase()
      counts[key] = (counts[key] ?? 0) + 1
    }

    const last = size - 1
    for (let i = 0; i < size; i++) {
      tally(layer.data[0]?.[i])
      tally(layer.data[last]?.[i])
      tally(layer.data[i]?.[0])
      tally(layer.data[i]?.[last])
    }

    const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1])
    if (ranked.length === 0) {
      notify('nothingToRemove', 'info')
      return
    }

    const backgroundColor = ranked[0]![0]
    const backgroundRgb = parsePixel(backgroundColor)

    setLayerData(
      layer.data.map(row => row.map((color) => {
        if (!color) return color
        if (color.toUpperCase() === backgroundColor) return ''
        const rgb = backgroundRgb && parsePixel(color)
        if (!rgb || !backgroundRgb) return color
        const distance = Math.hypot(rgb[0] - backgroundRgb[0], rgb[1] - backgroundRgb[1], rgb[2] - backgroundRgb[2])
        return distance <= BACKGROUND_TOLERANCE ? '' : color
      })),
      true
    )
    notify('backgroundRemoved')
  }

  // ─── Canvas size ──────────────────────────────────────────────────────────

  // Resizing starts over: pixel art can't be rescaled between grids without
  // either resampling or cropping, and the original chose a clean slate.
  function setCanvasSize(size: number) {
    if (size === canvasSize.value) return
    canvasSize.value = size
    for (const frame of frames.value) {
      for (const layer of frame.layers) layer.data = emptyGrid(size)
    }
    resetHistory()
    showNotice(t('pixelStitch.toast.canvasSizeChanged', { size: `${size}×${size}` }))
  }

  // ─── Palette ──────────────────────────────────────────────────────────────

  // Keeping onto a filled square replaces what was there: there is no remove,
  // so replacing is how an artist changes their mind.
  function keepColor(slot: number, color: string) {
    if (slot < 0 || slot >= KEPT_COLOR_COUNT || !isHexColor(color)) return
    keptColors.value[slot] = color.toUpperCase()
    notify('colorKept')
  }

  // ─── Selection / clipboard ────────────────────────────────────────────────

  function cancelSelection() {
    selection.value = null
    pastePreview.value = null
    clipboard.value = null
    selectionMode.value = null
  }

  function copySelection(cut = false) {
    const area = selection.value
    const layer = currentLayer.value
    if (!area || !layer || selectionMode.value !== 'selected') return

    const copied: PixelGrid = []
    for (let y = area.y; y < area.y + area.height; y++) {
      const row: string[] = []
      for (let x = area.x; x < area.x + area.width; x++) row.push(layer.data[y]?.[x] ?? '')
      copied.push(row)
    }

    if (cut) {
      const data = cloneGrid(layer.data)
      for (let y = area.y; y < area.y + area.height; y++) {
        for (let x = area.x; x < area.x + area.width; x++) {
          if (data[y]?.[x] !== undefined) data[y]![x] = ''
        }
      }
      setLayerData(data, true)
    }

    clipboard.value = copied
    selectionMode.value = 'pasting'
    pastePreview.value = { x: area.x, y: area.y }
    notify(cut ? 'cutMoveToPos' : 'copiedMoveToPos')
  }

  function beginPaste() {
    if (!clipboard.value || currentTool.value !== 'select') return
    selectionMode.value = 'pasting'
    pastePreview.value = { x: 0, y: 0 }
    notify('moveMouseToPaste')
  }

  // Pasting keeps the clipboard so the same stamp can be dropped repeatedly.
  function commitPaste() {
    const layer = currentLayer.value
    const stamp = clipboard.value
    const at = pastePreview.value
    if (!layer || !stamp || !at) return

    const size = canvasSize.value
    const data = cloneGrid(layer.data)
    for (let y = 0; y < stamp.length; y++) {
      for (let x = 0; x < stamp[y]!.length; x++) {
        const color = stamp[y]![x]
        if (!color) continue
        const targetX = at.x + x
        const targetY = at.y + y
        if (targetX >= 0 && targetX < size && targetY >= 0 && targetY < size) data[targetY]![targetX] = color
      }
    }
    setLayerData(data, true)
    selection.value = null
  }

  // Leaving the select tool drops any in-flight selection — every other tool
  // draws, and a stale marquee would sit on the canvas with nothing acting on it.
  watch(currentTool, (tool) => {
    if (tool !== 'select') cancelSelection()
  })

  watch(selectionMode, (mode) => {
    if (mode === 'selected') notify('selectionMade')
  })

  // ─── Load / save ──────────────────────────────────────────────────────────

  function toProjectData(): ProjectData {
    return {
      version: 1,
      canvasSize: canvasSize.value,
      fps: fps.value,
      currentFrameIndex: currentFrameIndex.value,
      frames: frames.value,
      ...(exportSettings.value ? { exportSettings: exportSettings.value } : {}),
      ...(isDefaultOnionSettings(onionSettings.value) ? {} : { onionSettings: { ...onionSettings.value } })
    }
  }

  function settingsForExport(kind: ExportKind): ExportSettings {
    return exportSettingsFor(exportSettings.value, kind)
  }

  function rememberExportSettings(kind: ExportKind, settings: ExportSettings) {
    exportSettings.value = { ...exportSettings.value, [kind]: { scale: settings.scale, whiteBackground: settings.whiteBackground } }
  }

  function applyProjectData(data: ProjectData) {
    // Files written before hiding became zero carry a `visible` flag; a layer
    // saved as hidden has to stay hidden rather than reappear at full strength.
    for (const frame of data.frames) {
      for (const layer of frame.layers) {
        const legacy = layer as typeof layer & { visible?: boolean }
        if (legacy.visible === false) layer.opacity = 0
        delete legacy.visible
      }
    }
    normalizeFrames(data.frames)

    frames.value = data.frames
    canvasSize.value = data.canvasSize
    fps.value = data.fps
    exportSettings.value = cleanExportSettings(data.exportSettings)
    onionSettings.value = cleanOnionSettings(data.onionSettings)
    currentFrameIndex.value = Math.min(data.currentFrameIndex, data.frames.length - 1)
    currentLayerIndex.value = 0
    resetHistory()
  }

  // Restoring happens on mount rather than in the refs' initialisers because
  // storage doesn't exist during SSR — the server would render one
  // document and the client would hydrate a different one.
  onMounted(async () => {
    const saved = projectId ? loadProject(projectId) : null
    if (saved) applyProjectData(saved)

    if (persist && !keptColorsLoaded.value) {
      keptColorsLoaded.value = true
      const saved = loadKeptColors()
      if (saved) keptColors.value = saved
    }

    // Restoring writes into the refs the autosave watches, but it is not an
    // edit. Saving it back would mark the project "edited just now" every time
    // its tab opens, and reorder the start screen's list a second later.
    await nextTick()
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = null
  })

  // Autosave is debounced because it serialises every pixel of every frame, and
  // a drag mutates the grid on each pointer move.
  let autoSaveTimer: ReturnType<typeof setTimeout> | null = null

  // A failed save is said once per run of failures, not on every stroke — the
  // notice line would otherwise repeat the same error as long as someone draws.
  let saveFailing = false

  function saveFailed() {
    if (saveFailing) return
    saveFailing = true
    notify(saveFailedNotice(), 'error')
  }

  // A host that writes in the background (to disk) only learns a save failed
  // after `saveProject` returned, and reports it here instead.
  if (projectId) onScopeDispose(onProjectSaveFailed(projectId, saveFailed))

  function saveNow() {
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = null
    if (!projectId) return
    const data = toProjectData()
    if (saveProject(projectId, data)) {
      saveFailing = false
      onSave?.(data)
    } else {
      saveFailed()
    }
  }

  watch([frames, canvasSize, fps, currentFrameIndex, exportSettings, onionSettings], () => {
    if (!persist) return
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = setTimeout(saveNow, 1000)
  }, { deep: true })

  watch(keptColors, (value) => {
    if (persist) saveKeptColors([...value])
  }, { deep: true })

  // Closing a tab unmounts its editor. A change still waiting on the debounce
  // is written now, or a stroke made in the last second would be lost.
  onBeforeUnmount(() => {
    if (autoSaveTimer) saveNow()
  })

  // Quitting the desktop app writes the same pending change, in every open
  // tab, before the window goes.
  if (projectId) {
    onScopeDispose(onSaveEverything(() => {
      if (autoSaveTimer) saveNow()
    }))
  }

  return {
    // notices
    notice,
    notify,
    showNotice,
    // document
    canvasSize,
    frames,
    currentFrameIndex,
    currentLayerIndex,
    currentFrame,
    currentLayer,
    fps,
    // tools
    currentColor,
    brushOpacity,
    currentTool,
    brushSize,
    eraserSize,
    gridVisible,
    zoom,
    fitZoom,
    setZoom,
    keptColors,
    isPlaying,
    animationPanelOpen,
    onionSkin,
    onionSettings,
    selection,
    clipboard,
    pastePreview,
    selectionMode,
    // history
    canUndo,
    canRedo,
    undo,
    redo,
    setLayerData,
    commitCurrentLayer,
    resetHistory,
    // layers
    addLayer,
    deleteLayer,
    toggleLayerHidden,
    setLayerOpacity,
    renameLayer,
    reorderLayer,
    setLayerOrder,
    settleLayerOrder,
    clearLayer,
    clearAllLayers,
    // frames
    addFrame,
    deleteFrame,
    duplicateFrame,
    reorderFrames,
    selectFrame,
    // transforms
    flipHorizontal,
    flipVertical,
    removeBackground,
    setCanvasSize,
    keepColor,
    // selection
    cancelSelection,
    copySelection,
    beginPaste,
    commitPaste,
    // project
    toProjectData,
    applyProjectData,
    // export windows
    settingsForExport,
    rememberExportSettings
  }
}
