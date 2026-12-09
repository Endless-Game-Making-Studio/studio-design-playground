import type { Meta, StoryObj } from '@nuxtjs/storybook'
import ProjectTabs from './ProjectTabs.vue'
import VoidHeader from './VoidHeader.vue'
import { useToolProjects } from '../../composables/useToolProjects'
import { createProjectStore } from '../../composables/toolProjects/store'
import type { ToolProjectSummary } from '../../composables/toolProjects/store'

interface StoryData { size: number }
interface StorySummary extends ToolProjectSummary { size: number }

// Never read or written: the stories run with `persist: false`.
const store = createProjectStore<StoryData, StorySummary>({
  prefix: 'threadbare-story',
  isData: (value): value is StoryData => typeof value === 'object' && value !== null,
  isSummary: (value): value is StorySummary => typeof value === 'object' && value !== null
})

const SAMPLES: StorySummary[] = [
  { id: 'cottage', name: 'Blue cottage', size: 256, createdAt: 0, updatedAt: 0 },
  { id: 'mill', name: 'Windmill by the river', size: 256, createdAt: 0, updatedAt: 0 },
  { id: 'tower', name: 'Tall tower with a very long name that gets cut off', size: 256, createdAt: 0, updatedAt: 0 }
]

const sizeBadge = (project: StorySummary) => ({ text: String(project.size), label: `${project.size}×${project.size}` })

interface Args {
  open: string[]
  active: string | null
  withBadge: boolean
}

const meta = {
  title: 'Threadbare Tools/ProjectTabs',
  tags: ['autodocs'],
  args: { open: ['cottage', 'mill', 'tower'], active: 'cottage', withBadge: false },
  render: args => ({
    components: { VoidHeader, ProjectTabs },
    setup() {
      const projects = useToolProjects({
        store,
        i18nPrefix: 'pixelStitch.projects',
        emptyData: (): StoryData => ({ size: 256 }),
        summarize: (data: StoryData) => ({ size: data.size }),
        persist: false
      })
      projects.projects.value = SAMPLES.map(project => ({ ...project }))
      projects.openIds.value = [...args.open]
      projects.activeId.value = args.active
      return { projects, badge: args.withBadge ? sizeBadge : undefined }
    },
    template: `
      <div class="w-[1100px]">
        <VoidHeader tool-name="Pixel Stitch">
          <ProjectTabs :projects="projects" i18n-prefix="pixelStitch.projects" :badge="badge" />
        </VoidHeader>
      </div>`
  })
} satisfies Meta<Args>

export default meta
type Story = StoryObj<typeof meta>

// Three projects open, no chip: each tab is named by its project alone.
export const SeveralTabs: Story = {}

// A tool whose projects differ in size shows it as a chip before the name.
export const WithBadge: Story = {
  args: { withBadge: true }
}

// A first visit: the start screen is the only tab, with no close and no "+".
export const StartTabAlone: Story = {
  args: { open: [], active: null }
}

// "+" was pressed: the start tab is in front and can be closed back to the
// tab it came from.
export const StartTabWithOthers: Story = {
  args: { active: null }
}

// Double-clicking a tab (or F2) swaps its name for a field.
export const Renaming: Story = {
  play: async ({ canvasElement }) => {
    const tab = canvasElement.querySelector('[role="tab"]')!
    tab.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await new Promise(resolve => setTimeout(resolve, 100))
  }
}
