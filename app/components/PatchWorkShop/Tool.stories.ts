import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Tool from './Tool.vue'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/Tool',
  component: Tool,
  tags: ['autodocs'],
  decorators: [() => ({ template: '<div class="flex h-[858px] w-[1440px] flex-col"><story /></div>' })]
} satisfies Meta<typeof Tool>

export default meta
type Story = StoryObj<typeof meta>

// The whole tool as the page shows it, with Storybook's own storage: on a
// first visit the start screen under a "New project" tab, then whatever
// projects were made here.
export const Default: Story = {}
