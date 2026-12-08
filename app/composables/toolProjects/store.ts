import { usePixelStitchHost } from '../pixelStitch/host'

/**
 * What a start screen lists about a project without loading its data. A tool
 * adds its own fields (Pixel Stitch: the board size).
 */
export interface ToolProjectSummary {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

export const PROJECT_NAME_MAX = 40

/** Which projects are open as tabs, in order, and which one is in front. */
export interface ToolWorkspace {
  open: string[]
  // None means the start screen is showing.
  active: string | null
}

export interface ProjectStoreOptions<Data, Summary extends ToolProjectSummary> {
  /** Every key starts with it: `${prefix}-projects`, `${prefix}-workspace`, `${prefix}-project:<id>`. */
  prefix: string
  // Stored entries come from older builds, hand edits or a full storage, so
  // nothing read back is trusted until these say so.
  isData: (value: unknown) => value is Data
  isSummary: (value: unknown) => value is Summary
  /** The tool's own keys the first render needs, read along with the index and workspace. */
  preloadKeys?: string[]
  /** Runs before the first read, for clearing out keys the tool no longer uses. */
  beforePreload?: () => void
}

/**
 * One tool's saved projects in the host's storage: the index (the list), the
 * workspace (open tabs) and each project's data under its own key. Goes
 * through the host on every call, so a desktop build's storage is used once
 * it has been installed.
 */
export function createProjectStore<Data, Summary extends ToolProjectSummary>(options: ProjectStoreOptions<Data, Summary>) {
  const { prefix, isData, isSummary, preloadKeys = [], beforePreload } = options
  const indexKey = `${prefix}-projects`
  const workspaceKey = `${prefix}-workspace`
  const projectKey = (id: string) => `${prefix}-project:${id}`

  const storage = () => usePixelStitchHost().storage

  /**
   * Reads what the first render needs: the index, the workspace, the tool's
   * own keys and every project open as a tab. Awaited behind the "nothing
   * renders until storage has been read" gate.
   */
  async function preloadStorage() {
    beforePreload?.()
    await storage().load([indexKey, workspaceKey, ...preloadKeys])
    await storage().load((loadWorkspace()?.open ?? []).map(projectKey))
  }

  /** Awaited before a closed project's tab mounts, so its editor can read it synchronously. */
  function preloadProject(id: string) {
    return storage().load([projectKey(id)])
  }

  /**
   * Calls back when a save of this project that returned true fails afterwards.
   * Returns the unsubscribe.
   */
  function onProjectSaveFailed(id: string, listener: () => void) {
    const key = projectKey(id)
    return storage().onWriteFailed((failed) => {
      if (failed === key) listener()
    })
  }

  function loadProject(id: string): Data | null {
    const parsed = storage().read(projectKey(id))
    return isData(parsed) ? parsed : null
  }

  function saveProject(id: string, data: Data): boolean {
    return storage().write(projectKey(id), data)
  }

  function deleteProject(id: string) {
    storage().remove(projectKey(id))
  }

  function loadIndex(): Summary[] | null {
    const parsed = storage().read(indexKey)
    return Array.isArray(parsed) ? parsed.filter(isSummary) : null
  }

  function saveIndex(index: Summary[]): boolean {
    return storage().write(indexKey, index)
  }

  function loadWorkspace(): ToolWorkspace | null {
    const parsed = storage().read(workspaceKey) as ToolWorkspace | null
    if (!parsed || !Array.isArray(parsed.open)) return null
    return {
      open: parsed.open.filter(id => typeof id === 'string'),
      active: typeof parsed.active === 'string' ? parsed.active : null
    }
  }

  function saveWorkspace(workspace: ToolWorkspace): boolean {
    return storage().write(workspaceKey, workspace)
  }

  return {
    preloadStorage,
    preloadProject,
    onProjectSaveFailed,
    loadProject,
    saveProject,
    deleteProject,
    loadIndex,
    saveIndex,
    loadWorkspace,
    saveWorkspace
  }
}

export type ProjectStore<Data, Summary extends ToolProjectSummary> = ReturnType<typeof createProjectStore<Data, Summary>>
