import { nextTick } from 'vue'
import type { ProjectData, ProjectSummary, Workspace } from './types'
import { usePixelStitchHost } from './host'
import { projectFileType } from './fileTypes'
import { KEPT_COLOR_COUNT } from './color'
import { isHexColor } from './project'
import { normalizeFrames } from './pixel'

// Before projects existed the tool kept one drawing under this key. It is only
// read once more, by the migration, and removed after.
const LEGACY_PROJECT_KEY = 'pixel-stitch-project'
const INDEX_KEY = 'pixel-stitch-projects'
const WORKSPACE_KEY = 'pixel-stitch-workspace'
const KEPT_COLORS_KEY = 'pixel-stitch-kept-colors'
// The editable palette of earlier builds. Never read: everyone starts again
// from Loom Colourways and empty squares, and the entry is removed.
const OLD_PALETTE_KEY = 'pixel-stitch-palette'
const projectKey = (id: string) => `pixel-stitch-project:${id}`

// A project file is user-supplied JSON, so nothing may be trusted: a saved file
// from an older build, a hand-edited one, or an unrelated .json all land here.
function isProjectData(value: unknown): value is ProjectData {
  if (!value || typeof value !== 'object') return false
  const data = value as ProjectData
  return (
    data.version === 1
    && typeof data.canvasSize === 'number'
    && typeof data.fps === 'number'
    && typeof data.currentFrameIndex === 'number'
    && Array.isArray(data.frames)
    && data.frames.length > 0
  )
}

function isSummary(value: unknown): value is ProjectSummary {
  if (!value || typeof value !== 'object') return false
  const entry = value as ProjectSummary
  return typeof entry.id === 'string'
    && typeof entry.name === 'string'
    && typeof entry.canvasSize === 'number'
    && typeof entry.updatedAt === 'number'
}

const read = (key: string) => usePixelStitchHost().storage.read(key)
const write = (key: string, value: unknown) => usePixelStitchHost().storage.write(key, value)
const remove = (key: string) => usePixelStitchHost().storage.remove(key)

/**
 * Reads what the first render needs: the projects list, the workspace, the
 * kept colours, the drawing from before projects existed, and every project open as
 * a tab. Awaited behind the "nothing renders until storage has been read" gate.
 * Also drops the old palette, so it goes on load even if no editor ever opens.
 */
export async function preloadStorage() {
  const { storage } = usePixelStitchHost()
  storage.remove(OLD_PALETTE_KEY)
  await storage.load([INDEX_KEY, WORKSPACE_KEY, KEPT_COLORS_KEY, LEGACY_PROJECT_KEY])
  await storage.load((loadWorkspace()?.open ?? []).map(projectKey))
}

/** Awaited before a closed project's tab mounts, so its editor can read it synchronously. */
export function preloadProject(id: string) {
  return usePixelStitchHost().storage.load([projectKey(id)])
}

/**
 * Calls back when a save of this project that returned true fails afterwards.
 * Returns the unsubscribe.
 */
export function onProjectSaveFailed(id: string, listener: () => void) {
  const key = projectKey(id)
  return usePixelStitchHost().storage.onWriteFailed((failed) => {
    if (failed === key) listener()
  })
}

// Each open editor's "write what's waiting on autosave now". Every tab stays
// mounted while open, so this holds one per open tab, front or not.
const pendingSaves = new Set<() => void>()

/** Registers an editor's flush for `saveEverything`. Returns the unregister. */
export function onSaveEverything(flush: () => void) {
  pendingSaves.add(flush)
  return () => pendingSaves.delete(flush)
}

/**
 * Writes every open editor's pending autosave and waits for the host to
 * finish writing. Resolves to whether everything landed. The desktop shell
 * awaits it before quitting.
 */
export async function saveEverything() {
  for (const flush of pendingSaves) flush()
  // A save updates the projects list's date, and its watcher writes the list
  // on the next tick.
  await nextTick()
  return usePixelStitchHost().storage.flush()
}

/** The `pixelStitch.toast` key for a failed save, worded for where the host keeps projects. */
export function saveFailedNotice() {
  return usePixelStitchHost().storage.kind === 'disk' ? 'diskSaveFailed' : 'storageFull'
}

export function loadProject(id: string): ProjectData | null {
  const parsed = read(projectKey(id))
  return isProjectData(parsed) ? parsed : null
}

export function saveProject(id: string, data: ProjectData): boolean {
  return write(projectKey(id), data)
}

export function deleteProject(id: string) {
  remove(projectKey(id))
}

export function loadIndex(): ProjectSummary[] | null {
  const parsed = read(INDEX_KEY)
  return Array.isArray(parsed) ? parsed.filter(isSummary) : null
}

export function saveIndex(index: ProjectSummary[]): boolean {
  return write(INDEX_KEY, index)
}

export function loadWorkspace(): Workspace | null {
  const parsed = read(WORKSPACE_KEY) as Workspace | null
  if (!parsed || !Array.isArray(parsed.open)) return null
  return {
    open: parsed.open.filter(id => typeof id === 'string'),
    active: typeof parsed.active === 'string' ? parsed.active : null
  }
}

export function saveWorkspace(workspace: Workspace): boolean {
  return write(WORKSPACE_KEY, workspace)
}

/** The single drawing saved before projects existed, if there still is one. */
export function loadLegacyProject(): ProjectData | null {
  const parsed = read(LEGACY_PROJECT_KEY)
  return isProjectData(parsed) ? parsed : null
}

// Separate from the read: the old entry only goes once its drawing has been
// written as a project, so a failed write can't lose it.
export function clearLegacyProject() {
  remove(LEGACY_PROJECT_KEY)
}

/**
 * The artist's kept colours, one entry per square (null for an empty one).
 * Anything unexpected in an entry reads as an empty square.
 */
export function loadKeptColors(): (string | null)[] | null {
  const parsed = read(KEPT_COLORS_KEY)
  if (!Array.isArray(parsed)) return null
  return Array.from({ length: KEPT_COLOR_COUNT }, (_, slot) => {
    const entry: unknown = parsed[slot]
    return typeof entry === 'string' && isHexColor(entry) ? entry : null
  })
}

export function saveKeptColors(colors: (string | null)[]) {
  write(KEPT_COLORS_KEY, colors)
}

// Characters Windows and macOS refuse in a file name. Everything else in the
// project's name — spaces, accents — is kept, so the file reads like the tab.
export function projectFileName(name: string) {
  const safe = name.replace(/[\\/:*?"<>|]+/g, '-').trim()
  return `${safe || 'pixel-stitch-project'}.tps`
}

/** Resolves to whether the file was saved; cancelling the window is not an error. */
export function saveProjectFile(data: ProjectData, name: string, t: (key: string) => string) {
  return usePixelStitchHost().saveFile({
    data: new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    suggestedName: projectFileName(name),
    types: [projectFileType(t)]
  })
}

/**
 * Asks for a project file and reads it. The web and desktop builds both come
 * through here, so a file saved on the platform opens the same way in the app.
 */
export async function openProjectFile(t: (key: string) => string): Promise<{ data: ProjectData, name: string } | null> {
  const file = await usePixelStitchHost().openFile({ types: [projectFileType(t)] })
  if (!file) return null
  try {
    const parsed = JSON.parse(await file.data.text())
    if (!isProjectData(parsed)) return null
    normalizeFrames(parsed.frames)
    return { data: parsed, name: file.name.replace(/\.(tps|json)$/i, '') }
  } catch {
    return null
  }
}
