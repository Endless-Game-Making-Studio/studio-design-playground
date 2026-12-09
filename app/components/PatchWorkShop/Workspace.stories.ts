import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Workspace from './Workspace.vue'
import { seedProjects, withProjects } from './storyProjects'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/Workspace',
  component: Workspace,
  tags: ['autodocs'],
  // Projects that never touch storage, so the editor doesn't either.
  decorators: [withProjects({ width: 'w-[1400px]', height: 'h-[780px]', seed: seedProjects(['cottage'], 'cottage') })],
  args: { projectId: 'cottage', active: true }
} satisfies Meta<typeof Workspace>

export default meta
type Story = StoryObj<typeof meta>

// One composition with nothing on it yet: Undo, Redo and the PNG sizes in
// the Save menu are disabled, the board opens at 200%.
export const Empty: Story = {}
