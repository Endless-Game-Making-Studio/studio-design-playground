import type { ComputedRef, Ref } from 'vue'
import { PROJECT_NAME_MAX } from '~/composables/toolProjects/store'
import type { ProjectStore, ToolProjectSummary } from '~/composables/toolProjects/store'

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function cleanName(name: string) {
  return name.trim().slice(0, PROJECT_NAME_MAX)
}

export interface ToolProjectsOptions<Data, Extra extends object, CreateArgs extends unknown[]> {
  store: ProjectStore<Data, ToolProjectSummary & Extra>
  /** Where the tool's project strings live, e.g. `pixelStitch.projects`. Needs `untitled`. */
  i18nPrefix: string
  /** A new project's data. Its arguments are what `create` takes after the name. */
  emptyData: (...args: CreateArgs) => Data
  /** The tool's own summary fields, kept in the index so the list needs no project data. */
  summarize: (data: Data) => Extra
  /**
   * Runs on a first visit (no index yet), for bringing over work a tool kept
   * before it had projects. `add` makes a project in a tab and says whether
   * its data was written.
   */
  migrate?: (add: (name: string, data: Data) => { id: string, saved: boolean }) => void
  // Off for Storybook, where a story's sample projects must not be written
  // over the developer's real ones.
  persist?: boolean
}

/**
 * Everything in a tool that spans more than one project: the saved projects,
 * which of them are open as tabs and in what order, and which tab is in front.
 * Each tab's document is its own editor, which saves its data under its
 * project's id and reports back through `touch`.
 *
 * No active tab means the start screen is showing.
 */
export function useToolProjects<Data, Extra extends object, CreateArgs extends unknown[]>(
  options: ToolProjectsOptions<Data, Extra, CreateArgs>
) {
  type Summary = ToolProjectSummary & Extra
  const { store, i18nPrefix, emptyData, summarize, migrate, persist = true } = options
  const { t } = useI18n()

  const projects = ref([]) as Ref<Summary[]>
  const openIds = ref<string[]>([])
  const activeId = ref<string | null>(null)
  // Storage only exists on the client, and a host may read it asynchronously,
  // so nothing is known until mount and the preload. The page waits on this
  // rather than flashing the start screen at someone whose tabs are about to
  // be restored.
  const ready = ref(!persist)

  // The tab "+" was pressed from, so dismissing the start screen goes back to
  // it rather than to whichever tab happens to be last.
  let returnTo: string | null = null

  const recentProjects = computed(() => [...projects.value].sort((a, b) => b.updatedAt - a.updatedAt))
  const openProjects = computed(() => openIds.value.map(id => byId(id)).filter(project => !!project))

  function byId(id: string) {
    return projects.value.find(project => project.id === id)
  }

  // Counts up from the highest "Untitled N" already taken, the same rule the
  // layer panel uses, so deleting "Untitled 2" doesn't hand its number out
  // again while "Untitled 3" exists. The pattern comes from the translation, so
  // "Sin título 4" counts in Spanish.
  function suggestName() {
    const marker = 987654321
    const [before = '', after = ''] = t(`${i18nPrefix}.untitled`, { n: marker }).split(String(marker))
    const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`^${escape(before)}(\\d+)${escape(after)}$`)
    const highest = projects.value.reduce((max, project) => {
      const match = pattern.exec(project.name)
      return match ? Math.max(max, Number(match[1])) : max
    }, 0)
    return t(`${i18nPrefix}.untitled`, { n: highest + 1 })
  }

  // The index is written here as well as by its watcher: a project whose
  // data landed but which the index left out is gone from the list after a
  // reload, so `saved` has to cover both writes.
  function add(name: string, data: Data) {
    const id = newId()
    const now = Date.now()
    const dataSaved = persist ? store.saveProject(id, data) : true
    // Key order is the stored JSON's order: id and name, the tool's fields, then the dates.
    projects.value.push({ id, name, ...summarize(data), createdAt: now, updatedAt: now } as Summary)
    const indexSaved = persist ? store.saveIndex(projects.value) : true
    openIds.value.push(id)
    activeId.value = id
    returnTo = null
    return { id, saved: dataSaved && indexSaved }
  }

  function create(name: string, ...args: CreateArgs) {
    const clean = cleanName(name)
    if (!clean) return null
    return add(clean, emptyData(...args))
  }

  /** A project file opens as a project of its own rather than over the open one. */
  function importProject(name: string, data: Data) {
    return add(cleanName(name) || suggestName(), data)
  }

  // A closed project is loaded before its tab mounts: the tab's editor reads
  // its data synchronously, and a host that keeps projects on disk only has
  // it in memory once loaded.
  async function open(id: string) {
    if (!byId(id)) return
    if (!openIds.value.includes(id)) {
      if (persist) await store.preloadProject(id)
      if (!byId(id)) return
      if (!openIds.value.includes(id)) openIds.value.push(id)
    }
    activeId.value = id
    returnTo = null
  }

  function activate(id: string) {
    if (!openIds.value.includes(id)) return
    activeId.value = id
    returnTo = null
  }

  function showStart() {
    if (activeId.value === null) return
    returnTo = activeId.value
    activeId.value = null
  }

  function closeStart() {
    if (openIds.value.length === 0) return
    activeId.value = returnTo && openIds.value.includes(returnTo) ? returnTo : openIds.value.at(-1)!
    returnTo = null
  }

  // Closing never deletes: the project stays in the start screen's list. The
  // tab's editor writes any change still waiting on autosave as it unmounts.
  function close(id: string) {
    const index = openIds.value.indexOf(id)
    if (index === -1) return
    openIds.value.splice(index, 1)
    if (activeId.value === id) activeId.value = openIds.value[index] ?? openIds.value[index - 1] ?? null
    if (returnTo === id) returnTo = null
  }

  function rename(id: string, name: string) {
    const project = byId(id)
    const clean = cleanName(name)
    if (project && clean) project.name = clean
  }

  async function remove(id: string) {
    close(id)
    // Wait for the tab's editor to unmount: it flushes its last save on the
    // way out, and deleting first would let that write the project back.
    await nextTick()
    if (persist) store.deleteProject(id)
    projects.value = projects.value.filter(project => project.id !== id)
  }

  /** Called by a tab's editor after each save, so the list's date and the tool's fields stay true. */
  function touch(id: string, data: Data) {
    const project = byId(id)
    if (!project) return
    project.updatedAt = Date.now()
    Object.assign(project, summarize(data))
  }

  async function restore() {
    await store.preloadStorage()
    const index = store.loadIndex()
    if (index) {
      projects.value = index
      const workspace = store.loadWorkspace()
      openIds.value = (workspace?.open ?? []).filter(id => byId(id))
      const active = workspace?.active ?? null
      activeId.value = active && openIds.value.includes(active) ? active : null
      if (activeId.value === null) returnTo = openIds.value.at(-1) ?? null
    } else {
      migrate?.(add)
    }
    ready.value = true
  }

  // Counts the index and workspace writes that failed, once per run of
  // failures, so a tool can tell the person the same way it does for a
  // project's own save. The next write that lands ends the run.
  const listSaveFailures = ref(0)
  const listsFailing = new Set<'index' | 'workspace'>()

  function listSaved(list: 'index' | 'workspace', saved: boolean) {
    if (saved) listsFailing.delete(list)
    else if (!listsFailing.has(list)) {
      listsFailing.add(list)
      listSaveFailures.value++
    }
  }

  if (persist) {
    onMounted(restore)

    watch(projects, (value) => {
      if (ready.value) listSaved('index', store.saveIndex(value))
    }, { deep: true })

    watch([openIds, activeId], () => {
      if (ready.value) listSaved('workspace', store.saveWorkspace({ open: [...openIds.value], active: activeId.value }))
    }, { deep: true })
  }

  return {
    projects,
    recentProjects,
    openIds,
    openProjects,
    activeId,
    ready,
    listSaveFailures,
    byId,
    suggestName,
    create,
    importProject,
    open,
    activate,
    showStart,
    closeStart,
    close,
    rename,
    remove,
    touch,
    restore
  }
}

/**
 * What the tab strip (`ThreadbareProjectTabs`) needs from a tool's projects.
 * Any `useToolProjects` result fits.
 */
export interface ProjectTabsSource<Summary extends ToolProjectSummary = ToolProjectSummary> {
  openIds: Ref<string[]>
  openProjects: ComputedRef<Summary[]>
  activeId: Ref<string | null>
  byId: (id: string) => Summary | undefined
  activate: (id: string) => void
  rename: (id: string, name: string) => void
  close: (id: string) => void
  showStart: () => void
  closeStart: () => void
}
