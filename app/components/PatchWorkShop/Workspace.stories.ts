import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Workspace from './Workspace.vue'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/Workspace',
  component: Workspace,
  tags: ['autodocs'],
  decorators: [() => ({ template: '<div class="flex h-[780px] w-[1400px] flex-col"><story /></div>' })]
} satisfies Meta<typeof Workspace>

export default meta
type Story = StoryObj<typeof meta>

// One composition with nothing on it yet: Undo, Redo and the PNG sizes in
// the Save menu are disabled, the board opens at 200%.
export const Empty: Story = {}
