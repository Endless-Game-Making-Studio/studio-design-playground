import { h } from 'vue'
import { providePatchWorkShopProjects, usePatchWorkShopProjects } from '../../composables/usePatchWorkShopProjects'
import type { PatchWorkShopProjects } from '../../composables/usePatchWorkShopProjects'
import type { ToolProjectSummary } from '../../composables/toolProjects/store'

const MINUTE = 60_000

/** Sample projects, newest first, with one long name to show truncation. */
export const SAMPLE_PROJECTS: ToolProjectSummary[] = [
  { id: 'cottage', name: 'Blue Cottage', createdAt: 0, updatedAt: Date.now() - 0.2 * MINUTE },
  { id: 'hut', name: 'Green Hut', createdAt: 0, updatedAt: Date.now() - 5 * MINUTE },
  { id: 'row', name: 'Rainbow Row', createdAt: 0, updatedAt: Date.now() - 26 * 60 * MINUTE },
  { id: 'mill', name: 'Mossy Mill by the river with the long wheel', createdAt: 0, updatedAt: Date.now() - 3 * 24 * 60 * MINUTE },
  { id: 'inn', name: 'Red Roof Inn', createdAt: 0, updatedAt: Date.now() - 14 * 24 * 60 * MINUTE }
]

/**
 * The tabs, the start screen and each workspace read the projects out of the
 * tool's `provide`, so none renders standalone. This builds projects that
 * never touch storage and provides them, seeded however the story needs.
 */
export function withProjects(options: { width?: string, height?: string, seed?: (projects: PatchWorkShopProjects) => void } = {}) {
  return () => ({
    setup() {
      const projects = usePatchWorkShopProjects({ persist: false })
      options.seed?.(projects)
      providePatchWorkShopProjects(projects)
    },
    render(this: { $slots: { default?: () => unknown } }) {
      return h('div', { class: ['flex flex-col', options.width ?? 'w-[1100px]', options.height ?? ''] }, this.$slots.default?.() as never)
    }
  })
}

export function seedProjects(open: string[], active: string | null) {
  return (projects: PatchWorkShopProjects) => {
    projects.projects.value = SAMPLE_PROJECTS.map(project => ({ ...project }))
    projects.openIds.value = open
    projects.activeId.value = active
  }
}
