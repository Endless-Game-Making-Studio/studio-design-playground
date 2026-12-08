import { test, expect } from '@playwright/test'
import { sampleAssets } from '../../app/composables/patchWorkShop/assets'
import { emptyProjectData, isProjectData, projectStore, readLayers, toProjectData } from '../../app/composables/patchWorkShop/persistence'
import type { Layer } from '../../app/composables/patchWorkShop/types'
import { setPixelStitchHost, usePixelStitchHost } from '../../app/composables/pixelStitch/host'
import type { HostStorage } from '../../app/composables/pixelStitch/host'

// Runs in Node, no browser: checks the `.tpw` project data on its own (what
// is written, what is accepted, what is left out) and the storage keys it
// lands under, so a format slip shows up here before it shows up in a file.

const [house, window1] = sampleAssets

function layer(overrides: Partial<Layer> & Pick<Layer, 'id' | 'assetId'>): Layer {
  const asset = sampleAssets.find(entry => entry.id === overrides.assetId)
  return {
    name: asset?.name ?? 'Missing',
    imageUrl: asset?.imageUrl ?? '/nowhere.png',
    visible: true,
    opacity: 1,
    locked: false,
    position: { x: 0, y: 0 },
    ...overrides
  }
}

const storedLayer = (overrides: Record<string, unknown> = {}) => ({
  id: 'a',
  assetId: house!.id,
  name: house!.name,
  visible: true,
  opacity: 1,
  locked: false,
  position: { x: 0, y: 0 },
  ...overrides
})

test('a new project is an empty 256 board in version 1', () => {
  expect(emptyProjectData()).toEqual({ version: 1, canvasSize: 256, layers: [] })
})

test('layers survive a save and a read, bottom first, through JSON', () => {
  const layers = [
    layer({ id: 'bottom', assetId: house!.id, position: { x: -12, y: 30 }, opacity: 0.5 }),
    layer({ id: 'top', assetId: window1!.id, name: 'Renamed', visible: false, locked: true, position: { x: 4.5, y: -7 } })
  ]
  const file = JSON.parse(JSON.stringify(toProjectData(layers), null, 2))

  expect(isProjectData(file)).toBe(true)
  expect(file.layers.map((entry: { id: string }) => entry.id)).toEqual(['bottom', 'top'])
  // The image isn't written: it is looked up from the asset on the way back.
  expect(file.layers[0]).not.toHaveProperty('imageUrl')
  expect(Object.keys(file.layers[0])).toEqual(['id', 'assetId', 'name', 'visible', 'opacity', 'locked', 'position'])

  const { layers: read, skipped } = readLayers(file)
  expect(skipped).toBe(0)
  expect(read).toEqual(layers)
})

test('the image is resolved from the asset id, not from what the file says', () => {
  const data = { version: 1, canvasSize: 256, layers: [storedLayer({ imageUrl: 'https://example.com/evil.png' })] }
  expect(isProjectData(data)).toBe(true)
  expect(readLayers(data as never).layers[0]!.imageUrl).toBe(house!.imageUrl)
})

test('only version 1 at 256 with a layer array is a project', () => {
  const valid = { version: 1, canvasSize: 256, layers: [] }
  expect(isProjectData(valid)).toBe(true)
  for (const bad of [
    null,
    undefined,
    'project',
    42,
    [],
    {},
    { ...valid, version: 2 },
    { ...valid, version: '1' },
    { ...valid, canvasSize: 128 },
    { ...valid, canvasSize: '256' },
    { version: 1, canvasSize: 256 },
    { ...valid, layers: {} },
    { ...valid, layers: 'a,b' }
  ]) {
    expect(isProjectData(bad), JSON.stringify(bad)).toBe(false)
  }
})

test('layers naming an unknown asset are left out and counted', () => {
  const data = {
    version: 1 as const,
    canvasSize: 256 as const,
    layers: [
      storedLayer({ id: 'kept-1' }),
      storedLayer({ id: 'gone', assetId: 'no-such-asset' }),
      storedLayer({ id: 'kept-2', assetId: window1!.id }),
      storedLayer({ id: 'gone-2', assetId: '' })
    ]
  }
  const { layers, skipped } = readLayers(data)
  expect(layers.map(entry => entry.id)).toEqual(['kept-1', 'kept-2'])
  expect(skipped).toBe(2)
})

test('a malformed layer costs only itself, and opacity is kept in 0..1', () => {
  const data = {
    version: 1 as const,
    canvasSize: 256 as const,
    layers: [
      null,
      'layer',
      storedLayer({ id: 'no-position', position: undefined }),
      storedLayer({ id: 'nan-x', position: { x: Number.NaN, y: 0 } }),
      storedLayer({ id: 'string-opacity', opacity: '1' }),
      storedLayer({ id: 'string-visible', visible: 'yes' }),
      storedLayer({ id: 'no-name', name: undefined }),
      storedLayer({ id: 7 }),
      storedLayer({ id: 'ok', opacity: 3 }),
      storedLayer({ id: 'ok', opacity: 0.2 }),
      storedLayer({ id: 'faint', opacity: -1 })
    ]
  }
  const { layers, skipped } = readLayers(data as never)
  expect(layers.map(entry => [entry.id, entry.opacity])).toEqual([['ok', 1], ['faint', 0]])
  expect(skipped).toBe(9)
})

test('projects are stored under the patchworkshop keys', async () => {
  const values = new Map<string, unknown>()
  const loaded: string[][] = []
  const storage: HostStorage = {
    kind: 'browser',
    load: async (keys) => {
      loaded.push(keys)
    },
    read: key => values.get(key) ?? null,
    write: (key, value) => {
      values.set(key, value)
      return true
    },
    remove: key => values.delete(key),
    onWriteFailed: () => () => {},
    flush: async () => true,
    whenIdle: async () => {}
  }
  const previous = usePixelStitchHost()
  setPixelStitchHost({ ...previous, storage })
  try {
    const data = toProjectData([layer({ id: 'a', assetId: house!.id })])
    projectStore.saveProject('p1', data)
    projectStore.saveIndex([{ id: 'p1', name: 'Hut', createdAt: 1, updatedAt: 2 }])
    projectStore.saveWorkspace({ open: ['p1'], active: 'p1' })
    expect([...values.keys()].sort()).toEqual(['patchworkshop-project:p1', 'patchworkshop-projects', 'patchworkshop-workspace'])

    expect(projectStore.loadProject('p1')).toEqual(data)
    expect(projectStore.loadIndex()).toEqual([{ id: 'p1', name: 'Hut', createdAt: 1, updatedAt: 2 }])
    expect(projectStore.loadWorkspace()).toEqual({ open: ['p1'], active: 'p1' })

    await projectStore.preloadStorage()
    expect(loaded).toEqual([['patchworkshop-projects', 'patchworkshop-workspace'], ['patchworkshop-project:p1']])

    // Something else under a project key (an older build, a hand edit) isn't
    // opened as a project.
    values.set('patchworkshop-project:p2', { version: 1, canvasSize: 64, layers: [] })
    expect(projectStore.loadProject('p2')).toBeNull()

    projectStore.deleteProject('p1')
    expect(values.has('patchworkshop-project:p1')).toBe(false)
  } finally {
    setPixelStitchHost(previous)
  }
})
