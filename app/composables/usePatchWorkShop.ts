import type { Layer, LibraryAsset, PatchWorkShopProjectData, Point } from '~/composables/patchWorkShop/types'
import { DEFAULT_ZOOM, MAX_HISTORY_STEPS, MAX_ZOOM, MIN_ZOOM } from '~/composables/patchWorkShop/types'
import { loadProject, onProjectSaveFailed, readLayers, saveProject, takeNewProject, toProjectData } from '~/composables/patchWorkShop/persistence'

function cloneLayers(layers: Layer[]): Layer[] {
  return layers.map(layer => ({ ...layer, position: { ...layer.position } }))
}

function newLayerId() {
  return `layer-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export type NoticeColor = 'success' | 'error' | 'info'

export interface Notice {
  id: number
  text: string
  color: NoticeColor
}

/**
 * A notice line's state: one message at a time, replacing the last, that
 * clears itself. Long enough to read; errors stay longer, as in Pixel Stitch.
 */
export function useNoticeLine() {
  const { t } = useI18n()
  const notice = ref<Notice | null>(null)
  let timer: ReturnType<typeof setTimeout> | null = null
  let serial = 0

  const NOTICE_MS = 2600
  const NOTICE_ERROR_MS = 5000

  function showNotice(text: string, color: NoticeColor = 'success') {
    if (timer) clearTimeout(timer)
    notice.value = { id: ++serial, text, color }
    timer = setTimeout(() => {
      notice.value = null
      timer = null
    }, color === 'error' ? NOTICE_ERROR_MS : NOTICE_MS)
  }

  /** Shows `patchworkshop.notice.<key>`; `count` picks the plural form. */
  function notify(key: string, color: NoticeColor = 'success', count?: number) {
    const text = count === undefined
      ? t(`patchworkshop.notice.${key}`)
      : t(`patchworkshop.notice.${key}`, { count }, count)
    showNotice(text, color)
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return { notice, showNotice, notify }
}

export interface PatchWorkShopOptions {
  /** The project this editor restores on mount and autosaves to. */
  projectId?: string
  /** Called after each autosave lands, with what was written. */
  onSave?: (data: PatchWorkShopProjectData) => void
  // Off for Storybook, where a story's sample pieces must not be written over
  // a real project. Defaults to whether there is a project to save to.
  persist?: boolean
}

/**
 * PatchWorkShop's scene state: the layer stack, selection, zoom/pan, the
 * undo/redo history and the single-layer clipboard. One instance per open
 * project, shared with every panel underneath through
 * `usePatchWorkShopContext`.
 */
export function usePatchWorkShop(options: PatchWorkShopOptions = {}) {
  const { projectId, onSave } = options
  const persist = !!projectId && (options.persist ?? true)
  const { notice, showNotice, notify } = useNoticeLine()
  const layers = ref<Layer[]>([])
  const selectedLayerId = ref<string | null>(null)

  // Returns the live entry, not a copy — the `*Live` mutators below rely on
  // writing straight through to the layer the canvas is already watching.
  function findLayer(id: string | null) {
    return layers.value.find(layer => layer.id === id) ?? null
  }

  const selectedLayer = computed(() => findLayer(selectedLayerId.value))

  const zoom = ref(DEFAULT_ZOOM)

  function setZoom(next: number) {
    zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
  }

  // ─── History ────────────────────────────────────────────────────────────

  const history = ref<Layer[][]>([cloneLayers(layers.value)])
  const historyIndex = ref(0)
  const canUndo = computed(() => historyIndex.value > 0)
  const canRedo = computed(() => historyIndex.value < history.value.length - 1)

  // Skips a push when nothing actually changed, so a click that turns out to
  // be a no-op (e.g. releasing a drag that never moved) doesn't burn a step.
  function pushHistory() {
    const snapshot = cloneLayers(layers.value)
    const current = history.value[historyIndex.value]
    if (current && JSON.stringify(current) === JSON.stringify(snapshot)) return

    const trimmed = history.value.slice(0, historyIndex.value + 1)
    trimmed.push(snapshot)
    history.value = trimmed.length > MAX_HISTORY_STEPS + 1
      ? trimmed.slice(trimmed.length - MAX_HISTORY_STEPS - 1)
      : trimmed
    historyIndex.value = history.value.length - 1
  }

  function applyHistoryEntry(entry: Layer[]) {
    layers.value = cloneLayers(entry)
    if (!layers.value.some(layer => layer.id === selectedLayerId.value)) selectedLayerId.value = null
  }

  function undo() {
    flushPendingReorder()
    if (!canUndo.value) return
    historyIndex.value -= 1
    applyHistoryEntry(history.value[historyIndex.value]!)
  }

  function redo() {
    flushPendingReorder()
    if (!canRedo.value) return
    historyIndex.value += 1
    applyHistoryEntry(history.value[historyIndex.value]!)
  }

  // ─── Layers ─────────────────────────────────────────────────────────────

  // New layers go on top: last in the array is drawn last, so it's the one
  // that ends up visually on top.
  function addLayer(asset: LibraryAsset, position: Point = { x: 0, y: 0 }) {
    const layer: Layer = {
      id: newLayerId(),
      assetId: asset.id,
      name: asset.name,
      imageUrl: asset.imageUrl,
      visible: true,
      opacity: 1,
      locked: false,
      position
    }
    layers.value.push(layer)
    selectedLayerId.value = layer.id
    pushHistory()
  }

  function selectLayer(id: string | null) {
    selectedLayerId.value = id
  }

  function deleteLayer(id: string) {
    const index = layers.value.findIndex(layer => layer.id === id)
    if (index === -1) return
    layers.value.splice(index, 1)
    if (selectedLayerId.value === id) selectedLayerId.value = null
    pushHistory()
  }

  function clearAll() {
    layers.value = []
    selectedLayerId.value = null
    pushHistory()
  }

  // The layer list arrives topmost-first from the panel (drag-to-reorder);
  // the canvas paints bottom-first, so store the reverse of what's handed in.
  //
  // motion-v's `ReorderGroup` reports the order continuously as a dragged row
  // passes its neighbours, not just once on drop — applying every one of
  // those as its own history entry would mean a single drag needs several
  // undos to reverse. Reordering settles instead: the array updates live for
  // an immediate redraw, and one history entry lands a beat after the last
  // change, once the drag (or a run of arrow-key presses) has stopped.
  const REORDER_SETTLE_MS = 300
  let reorderSettleTimer: ReturnType<typeof setTimeout> | null = null

  function setLayerOrderTopFirst(topFirst: Layer[]) {
    layers.value = [...topFirst].reverse()
    if (reorderSettleTimer !== null) clearTimeout(reorderSettleTimer)
    reorderSettleTimer = setTimeout(() => {
      reorderSettleTimer = null
      pushHistory()
    }, REORDER_SETTLE_MS)
  }

  // Undo/redo must never leave a just-finished reorder stranded mid-debounce,
  // or it would vanish the moment either ran `applyHistoryEntry`.
  function flushPendingReorder() {
    if (reorderSettleTimer === null) return
    clearTimeout(reorderSettleTimer)
    reorderSettleTimer = null
    pushHistory()
  }

  function toggleLayerVisible(id: string) {
    const layer = findLayer(id)
    if (!layer) return
    layer.visible = !layer.visible
    pushHistory()
  }

  function toggleLayerLocked(id: string) {
    const layer = findLayer(id)
    if (!layer) return
    layer.locked = !layer.locked
    pushHistory()
  }

  // Opacity and position both change continuously (a slider drag, a pointer
  // drag) — mutating live keeps the canvas responsive, and the matching
  // `end*` call folds the whole gesture into one history entry instead of one
  // per intermediate value.
  function setLayerOpacityLive(id: string, opacity: number) {
    const layer = findLayer(id)
    if (!layer) return
    layer.opacity = Math.min(1, Math.max(0, opacity))
  }

  function endLayerOpacity() {
    pushHistory()
  }

  function moveLayerLive(id: string, position: Point) {
    const layer = findLayer(id)
    if (!layer || layer.locked) return
    layer.position = position
  }

  function endLayerMove() {
    pushHistory()
  }

  // Arrow-key nudges are already discrete (one press, one step), so they push
  // straight away rather than needing a matching `end*` call.
  function nudgeLayer(id: string, dx: number, dy: number) {
    const layer = findLayer(id)
    if (!layer || layer.locked) return
    layer.position = { x: layer.position.x + dx, y: layer.position.y + dy }
    pushHistory()
  }

  // ─── Clipboard ──────────────────────────────────────────────────────────

  const clipboard = ref<Layer | null>(null)

  function copySelected() {
    if (!selectedLayer.value) return
    clipboard.value = { ...selectedLayer.value, position: { ...selectedLayer.value.position } }
  }

  // The pasted copy is unlocked regardless of the original's lock state, and
  // nudged so it's visibly a new layer rather than sitting exactly on top of
  // its source.
  const PASTE_OFFSET = 16

  function paste() {
    if (!clipboard.value) return
    const source = clipboard.value
    const layer: Layer = {
      ...source,
      id: newLayerId(),
      locked: false,
      position: { x: source.position.x + PASTE_OFFSET, y: source.position.y + PASTE_OFFSET }
    }
    layers.value.push(layer)
    selectedLayerId.value = layer.id
    pushHistory()
  }

  // ─── Project ────────────────────────────────────────────────────────────

  // Restored on mount rather than in the refs' initialisers: storage doesn't
  // exist during SSR, and the server and the client would render different
  // compositions. Undo starts from what was loaded, not from an empty board.
  onMounted(async () => {
    // A project just created or opened from a file brings its composition
    // along, in case storage refused it.
    const fresh = persist ? takeNewProject(projectId!) : undefined
    const saved = fresh?.data ?? (persist ? loadProject(projectId!) : null)
    // A fresh project's layers were read already; only what came from storage
    // can still hold layers the library doesn't have.
    let skipped = fresh?.skipped ?? 0
    if (saved) {
      const read = readLayers(saved)
      layers.value = read.layers
      if (!fresh) skipped = read.skipped
      history.value = [cloneLayers(layers.value)]
      historyIndex.value = 0
    }
    if (fresh && !fresh.saved) saveFailed()
    else if (skipped) notify('skippedPieces', 'info', skipped)
    else if (fresh?.opened) notify('projectOpened')

    // Loading writes into the layers the autosave watches, but it is not an
    // edit. Saving it back would mark the project "edited just now" every
    // time its tab opens.
    await nextTick()
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = null
  })

  // Debounced: a drag moves a layer on every pointer move.
  const AUTOSAVE_MS = 1000
  let autoSaveTimer: ReturnType<typeof setTimeout> | null = null

  // A failed save is said once per run of failures, not on every change: the
  // notice line would otherwise repeat the same error as long as someone
  // keeps building. The next save that lands resets it.
  let saveFailing = false

  function saveFailed() {
    if (saveFailing) return
    saveFailing = true
    notify('storageFull', 'error')
  }

  // A host that writes in the background only learns a save failed after
  // `saveProject` returned, and reports it here instead.
  if (persist) onScopeDispose(onProjectSaveFailed(projectId!, saveFailed))

  function saveNow() {
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = null
    if (!persist) return
    const data = toProjectData(layers.value)
    if (saveProject(projectId!, data)) {
      saveFailing = false
      onSave?.(data)
    } else {
      saveFailed()
    }
  }

  watch(layers, () => {
    if (!persist) return
    if (autoSaveTimer) clearTimeout(autoSaveTimer)
    autoSaveTimer = setTimeout(saveNow, AUTOSAVE_MS)
  }, { deep: true })

  // Closing a tab unmounts its editor. A change still waiting on the debounce
  // is written now, or a piece placed in the last second would be lost.
  onBeforeUnmount(() => {
    if (autoSaveTimer) saveNow()
  })

  return {
    notice,
    showNotice,
    notify,
    saveFailed,

    layers,
    findLayer,
    selectedLayerId,
    selectedLayer,
    selectLayer,

    zoom,
    setZoom,

    addLayer,
    deleteLayer,
    clearAll,
    setLayerOrderTopFirst,
    toggleLayerVisible,
    toggleLayerLocked,
    setLayerOpacityLive,
    endLayerOpacity,
    moveLayerLive,
    endLayerMove,
    nudgeLayer,

    clipboard,
    copySelected,
    paste,

    canUndo,
    canRedo,
    undo,
    redo
  }
}
