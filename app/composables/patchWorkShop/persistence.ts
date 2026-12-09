import type { Layer, PatchWorkShopProjectData, StoredLayer } from './types'
import { CANVAS_SIZE } from './types'
import { sampleAssets } from './assets'
import { createProjectStore } from '../toolProjects/store'
import type { ToolProjectSummary } from '../toolProjects/store'
import { usePixelStitchHost } from '../pixelStitch/host'
import { projectFileType } from './fileTypes'

const assetsById = new Map(sampleAssets.map(asset => [asset.id, asset]))

export function emptyProjectData(): PatchWorkShopProjectData {
  return { version: 1, canvasSize: CANVAS_SIZE, layers: [] }
}

// Stored projects and opened files are both read here, and either may come
// from a hand edit, an older build or an unrelated .json, so nothing is
// trusted. Each layer is checked on its own later (`readLayers`), so one bad
// layer doesn't cost the whole composition.
export function isProjectData(value: unknown): value is PatchWorkShopProjectData {
  if (!value || typeof value !== 'object') return false
  const data = value as PatchWorkShopProjectData
  return data.version === 1 && data.canvasSize === CANVAS_SIZE && Array.isArray(data.layers)
}

function isSummary(value: unknown): value is ToolProjectSummary {
  if (!value || typeof value !== 'object') return false
  const entry = value as ToolProjectSummary
  return typeof entry.id === 'string'
    && typeof entry.name === 'string'
    && typeof entry.updatedAt === 'number'
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function isStoredLayer(value: unknown): value is StoredLayer {
  if (!value || typeof value !== 'object') return false
  const layer = value as StoredLayer
  return typeof layer.id === 'string'
    && typeof layer.assetId === 'string'
    && typeof layer.name === 'string'
    && typeof layer.visible === 'boolean'
    && typeof layer.locked === 'boolean'
    && isFiniteNumber(layer.opacity)
    && !!layer.position
    && isFiniteNumber(layer.position.x)
    && isFiniteNumber(layer.position.y)
}

/**
 * The editor's layers from a project, bottom first. A layer that fails the
 * checks, names an asset the catalogue doesn't have, or repeats an id already
 * read is left out, and counted in `skipped` so an open can say so.
 */
export function readLayers(data: PatchWorkShopProjectData): { layers: Layer[], skipped: number } {
  const layers: Layer[] = []
  const seen = new Set<string>()
  for (const entry of data.layers) {
    const asset = isStoredLayer(entry) ? assetsById.get(entry.assetId) : undefined
    if (!asset || seen.has(entry.id)) continue
    seen.add(entry.id)
    layers.push({
      id: entry.id,
      assetId: entry.assetId,
      name: entry.name,
      imageUrl: asset.imageUrl,
      visible: entry.visible,
      opacity: Math.min(1, Math.max(0, entry.opacity)),
      locked: entry.locked,
      position: { x: entry.position.x, y: entry.position.y }
    })
  }
  return { layers, skipped: data.layers.length - layers.length }
}

// Key order is the file's: `.tpw` is written straight from this object.
export function toProjectData(layers: Layer[]): PatchWorkShopProjectData {
  return {
    version: 1,
    canvasSize: CANVAS_SIZE,
    layers: layers.map(layer => ({
      id: layer.id,
      assetId: layer.assetId,
      name: layer.name,
      visible: layer.visible,
      opacity: layer.opacity,
      locked: layer.locked,
      position: { x: layer.position.x, y: layer.position.y }
    }))
  }
}

/** PatchWorkShop's projects under the `patchworkshop-` keys. */
export const projectStore = createProjectStore<PatchWorkShopProjectData, ToolProjectSummary>({
  prefix: 'patchworkshop',
  isData: isProjectData,
  isSummary
})

export const { loadProject, saveProject, preloadProject, onProjectSaveFailed } = projectStore

// ─── Files ──────────────────────────────────────────────────────────────────

type Translate = (key: string) => string

// Characters Windows and macOS refuse in a file name. Everything else in the
// project's name (spaces, accents) is kept, so the file reads like the tab.
function fileBaseName(name: string) {
  return name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'patchworkshop-project'
}

export function projectFileName(name: string) {
  return `${fileBaseName(name)}.tpw`
}

export function pngFileName(name: string) {
  return `${fileBaseName(name)}.png`
}

/** Resolves to whether the file was saved; cancelling the window is not an error. */
export function saveProjectFile(data: PatchWorkShopProjectData, name: string, t: Translate) {
  return usePixelStitchHost().saveFile({
    data: new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    suggestedName: projectFileName(name),
    types: [projectFileType(t)]
  })
}

/**
 * Asks for a project file and reads it. Resolves to null when the window is
 * cancelled, and rejects when the file isn't a PatchWorkShop project.
 */
export async function openProjectFile(t: Translate): Promise<{ data: PatchWorkShopProjectData, name: string } | null> {
  const file = await usePixelStitchHost().openFile({ types: [projectFileType(t)] })
  if (!file) return null
  const parsed: unknown = JSON.parse(await file.data.text())
  if (!isProjectData(parsed)) throw new Error('Not a PatchWorkShop project')
  return { data: parsed, name: file.name.replace(/\.(tpw|json)$/i, '') }
}

interface NewProject {
  data: PatchWorkShopProjectData
  skipped: number
  saved: boolean
  /** Came from a file, so its editor says it opened. */
  opened?: boolean
}

// What a new tab's editor needs from the create or open that made it: how
// many layers were left out, whether storage took it, and the composition
// itself in case storage refused it (the editor would otherwise restore
// nothing).
const newProjects = new Map<string, NewProject>()

/** Called right after a project is created or opened, before its tab mounts. */
export function handOffNewProject(projectId: string, project: NewProject) {
  newProjects.set(projectId, project)
}

/** Taken once by the editor of a project that was just created or opened. */
export function takeNewProject(projectId: string) {
  const project = newProjects.get(projectId)
  newProjects.delete(projectId)
  return project
}

/**
 * Asks for a project file and opens it as a new project in a new tab, never
 * over the one on screen. Layers that can't be read are dropped before the
 * project is stored; the new tab's editor says how many.
 */
export async function openProjectFileInNewTab(
  projects: { importProject: (name: string, data: PatchWorkShopProjectData) => { id: string, saved: boolean } },
  t: Translate
): Promise<'opened' | 'cancelled' | 'failed'> {
  let file
  try {
    file = await openProjectFile(t)
  } catch {
    return 'failed'
  }
  if (!file) return 'cancelled'
  const { layers, skipped } = readLayers(file.data)
  const data = toProjectData(layers)
  const { id, saved } = projects.importProject(file.name, data)
  handOffNewProject(id, { data, skipped, saved, opened: true })
  return 'opened'
}
