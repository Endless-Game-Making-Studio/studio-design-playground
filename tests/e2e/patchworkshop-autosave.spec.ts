import { test, expect } from '@playwright/test'
import { mock } from 'node:test'
import * as vue from 'vue'
import { sampleAssets } from '../../app/composables/patchWorkShop/assets'
import { toProjectData } from '../../app/composables/patchWorkShop/persistence'
import type { Layer, PatchWorkShopProjectData } from '../../app/composables/patchWorkShop/types'
import { setPixelStitchHost, usePixelStitchHost } from '../../app/composables/pixelStitch/host'
import type { HostStorage, PixelStitchHost } from '../../app/composables/pixelStitch/host'
import type { usePatchWorkShop as UsePatchWorkShop } from '../../app/composables/usePatchWorkShop'

// Runs in Node, no browser, with fake timers: mounts the real editor
// composable in a renderer that draws nothing, against a stand-in storage,
// and checks when the autosave writes and what it reports.

// The composable relies on Nuxt's auto-imports, which only exist inside the
// app build. Here they are put on the global scope before it is loaded.
Object.assign(globalThis, {
  ref: vue.ref,
  computed: vue.computed,
  watch: vue.watch,
  nextTick: vue.nextTick,
  onMounted: vue.onMounted,
  onBeforeUnmount: vue.onBeforeUnmount,
  onScopeDispose: vue.onScopeDispose,
  useI18n: () => ({ t: (key: string) => key })
})

let usePatchWorkShop: typeof UsePatchWorkShop

test.beforeAll(async () => {
  ({ usePatchWorkShop } = await import('../../app/composables/usePatchWorkShop'))
})

const [house, window1, door] = sampleAssets
const PROJECT_KEY = 'patchworkshop-project:p1'

function storedLayer(overrides: Partial<Layer> & Pick<Layer, 'id' | 'assetId'>): Layer {
  return {
    name: 'Piece',
    imageUrl: '',
    visible: true,
    opacity: 1,
    locked: false,
    position: { x: 0, y: 0 },
    ...overrides
  }
}

const renderer = vue.createRenderer<object, object>({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  insert: () => {},
  remove: () => {},
  setText: () => {},
  setElementText: () => {},
  parentNode: () => null,
  nextSibling: () => null,
  patchProp: () => {}
})

let previousHost: PixelStitchHost
let values: Map<string, unknown>
let writes: { key: string, value: unknown }[]
let writeSucceeds: boolean
let mounted: vue.App[]

test.beforeEach(() => {
  values = new Map()
  writes = []
  writeSucceeds = true
  mounted = []
  const storage: HostStorage = {
    kind: 'browser',
    load: async () => {},
    read: key => values.get(key) ?? null,
    write: (key, value) => {
      writes.push({ key, value })
      if (!writeSucceeds) return false
      values.set(key, value)
      return true
    },
    remove: key => values.delete(key),
    onWriteFailed: () => () => {},
    flush: async () => true,
    whenIdle: async () => {}
  }
  previousHost = usePixelStitchHost()
  setPixelStitchHost({ ...previousHost, storage })
  mock.timers.enable({ apis: ['setTimeout'] })
})

test.afterEach(() => {
  for (const app of mounted) app.unmount()
  mock.timers.reset()
  setPixelStitchHost(previousHost)
})

// Mounting runs `onMounted`; the restore then waits a tick for the layer
// watcher, so let Vue's queue settle before checking anything.
async function settle() {
  for (let i = 0; i < 3; i++) await vue.nextTick()
}

async function openEditor(options: Parameters<typeof UsePatchWorkShop>[0] = {}) {
  const saves: PatchWorkShopProjectData[] = []
  let editor!: ReturnType<typeof UsePatchWorkShop>
  const app = renderer.createApp({
    setup() {
      editor = usePatchWorkShop({ onSave: data => saves.push(data), ...options })
      return () => null
    }
  })
  app.mount({})
  mounted.push(app)
  await settle()
  return {
    editor,
    saves,
    close() {
      mounted.splice(mounted.indexOf(app), 1)
      app.unmount()
    }
  }
}

function projectWrites() {
  return writes.filter(write => write.key === PROJECT_KEY)
}

test('restoring a project is not an edit: nothing is saved or reported', async () => {
  values.set(PROJECT_KEY, toProjectData([
    storedLayer({ id: 'a', assetId: house!.id, position: { x: 10, y: -5 } }),
    storedLayer({ id: 'gone', assetId: 'no-such-asset' }),
    storedLayer({ id: 'b', assetId: window1!.id })
  ]))

  const { editor, saves } = await openEditor({ projectId: 'p1' })

  expect(editor.layers.value.map(layer => layer.id)).toEqual(['a', 'b'])
  expect(editor.layers.value[0]!.imageUrl).toBe(house!.imageUrl)
  expect(editor.layers.value[0]!.position).toEqual({ x: 10, y: -5 })

  mock.timers.tick(5000)
  await settle()
  expect(projectWrites()).toHaveLength(0)
  expect(saves).toHaveLength(0)
})

test('undo history starts empty after a load', async () => {
  values.set(PROJECT_KEY, toProjectData([storedLayer({ id: 'a', assetId: house!.id })]))

  const { editor } = await openEditor({ projectId: 'p1' })

  expect(editor.canUndo.value).toBe(false)
  expect(editor.canRedo.value).toBe(false)
  editor.undo()
  expect(editor.layers.value.map(layer => layer.id)).toEqual(['a'])

  editor.addLayer(window1!)
  expect(editor.canUndo.value).toBe(true)
  editor.undo()
  expect(editor.layers.value.map(layer => layer.id)).toEqual(['a'])
  expect(editor.canUndo.value).toBe(false)
})

test('a save lands 1 s after the last edit, and a run of edits is one save', async () => {
  const { editor, saves } = await openEditor({ projectId: 'p1' })

  editor.addLayer(house!, { x: 0, y: 0 })
  await settle()
  mock.timers.tick(600)
  const id = editor.layers.value[0]!.id
  editor.nudgeLayer(id, 3, 0)
  await settle()
  mock.timers.tick(600)
  editor.addLayer(door!, { x: 0, y: 40 })
  await settle()

  mock.timers.tick(999)
  expect(projectWrites()).toHaveLength(0)
  expect(saves).toHaveLength(0)

  mock.timers.tick(1)
  expect(projectWrites()).toHaveLength(1)
  expect(saves).toHaveLength(1)
  const saved = values.get(PROJECT_KEY) as PatchWorkShopProjectData
  expect(saves[0]).toEqual(saved)
  expect(saved.layers.map(layer => [layer.assetId, layer.position])).toEqual([
    [house!.id, { x: 3, y: 0 }],
    [door!.id, { x: 0, y: 40 }]
  ])

  mock.timers.tick(5000)
  expect(projectWrites()).toHaveLength(1)
})

test('zoom and selection are not edits and never saved', async () => {
  values.set(PROJECT_KEY, toProjectData([storedLayer({ id: 'a', assetId: house!.id })]))
  const { editor, saves } = await openEditor({ projectId: 'p1' })

  editor.setZoom(4)
  editor.selectLayer('a')
  await settle()
  mock.timers.tick(5000)
  expect(projectWrites()).toHaveLength(0)
  expect(saves).toHaveLength(0)
})

test('zoom starts at 200% in every tab and is not stored', async () => {
  const first = await openEditor({ projectId: 'p1' })
  expect(first.editor.zoom.value).toBe(2)

  first.editor.setZoom(4)
  first.editor.addLayer(house!)
  await settle()
  mock.timers.tick(1000)
  expect(Object.keys(values.get(PROJECT_KEY) as object)).toEqual(['version', 'canvasSize', 'layers'])
  first.close()

  const second = await openEditor({ projectId: 'p1' })
  expect(second.editor.layers.value).toHaveLength(1)
  expect(second.editor.zoom.value).toBe(2)
})

test('closing the tab writes a pending save at once', async () => {
  const { editor, saves, close } = await openEditor({ projectId: 'p1' })

  editor.addLayer(house!, { x: 7, y: 8 })
  await settle()
  mock.timers.tick(200)
  expect(projectWrites()).toHaveLength(0)

  close()
  expect(projectWrites()).toHaveLength(1)
  expect(saves).toHaveLength(1)
  expect((values.get(PROJECT_KEY) as PatchWorkShopProjectData).layers[0]!.position).toEqual({ x: 7, y: 8 })

  mock.timers.tick(5000)
  expect(projectWrites()).toHaveLength(1)
})

test('closing with nothing pending writes nothing', async () => {
  values.set(PROJECT_KEY, toProjectData([storedLayer({ id: 'a', assetId: house!.id })]))
  const { close } = await openEditor({ projectId: 'p1' })
  close()
  expect(projectWrites()).toHaveLength(0)
})

test('a save the storage refuses does not throw and is not reported', async () => {
  writeSucceeds = false
  const { editor, saves, close } = await openEditor({ projectId: 'p1' })

  editor.addLayer(house!)
  await settle()
  expect(() => mock.timers.tick(1000)).not.toThrow()
  expect(projectWrites()).toHaveLength(1)
  expect(saves).toHaveLength(0)

  editor.addLayer(door!)
  await settle()
  expect(() => close()).not.toThrow()
  expect(projectWrites()).toHaveLength(2)
  expect(saves).toHaveLength(0)
})

test('an editor without persistence never writes', async () => {
  const { editor, saves, close } = await openEditor({ projectId: 'p1', persist: false })
  editor.addLayer(house!)
  await settle()
  mock.timers.tick(5000)
  close()
  expect(writes).toHaveLength(0)
  expect(saves).toHaveLength(0)
})
