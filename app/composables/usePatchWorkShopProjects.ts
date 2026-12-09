import type { InjectionKey } from 'vue'
import { emptyProjectData, handOffNewProject, projectStore } from '~/composables/patchWorkShop/persistence'
import { useToolProjects } from '~/composables/useToolProjects'

/**
 * PatchWorkShop's projects and tabs (`useToolProjects` under the
 * `patchworkshop-` keys). Every composition is 256 × 256, so a new project
 * takes only a name and the list keeps nothing beyond the shared summary.
 */
export function usePatchWorkShopProjects(options: { persist?: boolean } = {}) {
  const persist = options.persist ?? true
  const projects = useToolProjects({
    store: projectStore,
    i18nPrefix: 'patchworkshop.projects',
    emptyData: emptyProjectData,
    summarize: () => ({}),
    persist
  })

  // With nothing saved, the tool opens straight into a new project. This runs
  // once, before the first render after storage is read, so the start screen
  // never flashes; deleting every project from the start screen later leaves
  // it showing. The editor reports a refused save, as it does after Create.
  if (persist) {
    watch(projects.ready, () => {
      if (projects.projects.value.length > 0) return
      const created = projects.create(projects.suggestName())
      if (created) handOffNewProject(created.id, { data: emptyProjectData(), skipped: 0, saved: created.saved })
    }, { once: true })
  }

  // Each tab's editor follows it, so a story's editors don't write either.
  return { ...projects, persist }
}

export type PatchWorkShopProjects = ReturnType<typeof usePatchWorkShopProjects>

const PROJECTS_KEY: InjectionKey<PatchWorkShopProjects> = Symbol('patchworkshop-projects')

export function providePatchWorkShopProjects(projects: PatchWorkShopProjects) {
  provide(PROJECTS_KEY, projects)
}

export function usePatchWorkShopProjectsContext(): PatchWorkShopProjects {
  const projects = inject(PROJECTS_KEY, null)
  if (!projects) throw new Error('PatchWorkShop project tabs must be rendered inside the PatchWorkShop page')
  return projects
}

const FOCUS_OPENED_KEY: InjectionKey<() => void> = Symbol('patchworkshop-focus-opened')

/**
 * What to focus once a project file has opened in a new tab. The tool owns
 * the tab strip, so it hands this down to the two places a file is opened.
 */
export function provideFocusOpenedProject(focus: () => void) {
  provide(FOCUS_OPENED_KEY, focus)
}

// A story renders the start screen or an editor without the tab strip, so
// there is nothing to focus there.
export function useFocusOpenedProject(): () => void {
  return inject(FOCUS_OPENED_KEY, () => {})
}
