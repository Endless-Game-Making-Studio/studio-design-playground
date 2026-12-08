import type { Meta, StoryObj } from '@nuxtjs/storybook'
import VoidHeader from './VoidHeader.vue'
import ProjectTabs from '../PixelStitch/ProjectTabs.vue'
import { SAMPLE_PROJECTS, seedProjects, withProjects } from '../PixelStitch/storyProjects'

const meta = {
  title: 'Threadbare Tools/VoidHeader',
  component: VoidHeader,
  tags: ['autodocs'],
  args: { toolName: 'Pixel Stitch' },
  decorators: [withProjects({ width: 'w-[1200px]', seed: seedProjects(['hero', 'heart'], 'hero') })]
} satisfies Meta<typeof VoidHeader>

export default meta
type Story = StoryObj<typeof meta>

// Pixel Stitch's header: two projects open, the first in front.
export const WithProjectTabs: Story = {
  render: args => ({
    components: { VoidHeader, ProjectTabs },
    setup: () => ({ args }),
    template: '<VoidHeader v-bind="args"><ProjectTabs /></VoidHeader>'
  })
}

// "+" was pressed: the start screen is the tab in front.
export const StartScreenInFront: Story = {
  ...WithProjectTabs,
  decorators: [withProjects({ width: 'w-[1200px]', seed: seedProjects(['hero', 'heart'], null) })]
}

// More tabs than fit: the tabs scroll sideways under the logo's edge.
export const Overflowing: Story = {
  ...WithProjectTabs,
  decorators: [withProjects({ width: 'w-[900px]', seed: seedProjects(SAMPLE_PROJECTS.map(project => project.id), 'boss') })]
}

// No tabs: the header alone, as a tool with a single document would show it.
export const Empty: Story = {}

// A name longer than "Pixel Stitch" ends where that one does and grows to
// the left, under the logo.
export const LongToolName: Story = {
  args: { toolName: 'PatchWorkShop' }
}
