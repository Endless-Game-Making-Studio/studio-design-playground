import type { InjectionKey } from 'vue'
import type { ProjectData } from '~/composables/pixelStitch/types'
import { createFrame } from '~/composables/pixelStitch/project'
import { clearLegacyProject, loadLegacyProject, projectStore } from '~/composables/pixelStitch/persistence'
import { useToolProjects } from '~/composables/useToolProjects'

export function emptyProject(size: number): ProjectData {
  return { version: 1, canvasSize: size, fps: 8, currentFrameIndex: 0, frames: [createFrame(size, Date.now())] }
}

/**
 * Pixel Stitch's projects and tabs (`useToolProjects` under the
 * `pixel-stitch-` keys). A new project takes its board size, and the list keeps
 * each project's size so the tabs and the start screen can show it.
 */
export function usePixelStitchProjects(options: { persist?: boolean } = {}) {
  const { t } = useI18n()
  return useToolProjects({
    store: projectStore,
    i18nPrefix: 'pixelStitch.projects',
    emptyData: emptyProject,
    summarize: (data: ProjectData) => ({ canvasSize: data.canvasSize }),
    // First visit since projects arrived: a drawing from the single-project
    // version becomes a project in a tab, so nobody finds their work gone.
    migrate: (add) => {
      const legacy = loadLegacyProject()
      if (legacy && add(t('pixelStitch.projects.untitled', { n: 1 }), legacy).saved) clearLegacyProject()
    },
    persist: options.persist
  })
}

export type PixelStitchProjects = ReturnType<typeof usePixelStitchProjects>

const PROJECTS_KEY: InjectionKey<PixelStitchProjects> = Symbol('pixel-stitch-projects')

export function providePixelStitchProjects(projects: PixelStitchProjects) {
  provide(PROJECTS_KEY, projects)
}

export function usePixelStitchProjectsContext(): PixelStitchProjects {
  const projects = inject(PROJECTS_KEY, null)
  if (!projects) throw new Error('Pixel Stitch project tabs must be rendered inside the Pixel Stitch page')
  return projects
}
