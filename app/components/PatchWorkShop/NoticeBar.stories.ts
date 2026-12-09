import type { Meta, StoryObj } from '@nuxtjs/storybook'
import NoticeBar from './NoticeBar.vue'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/NoticeBar',
  component: NoticeBar,
  tags: ['autodocs'],
  args: { notice: { id: 1, text: 'Project saved', color: 'success' } },
  decorators: [() => ({ template: '<div class="w-[720px]"><story /></div>' })]
} satisfies Meta<typeof NoticeBar>

export default meta
type Story = StoryObj<typeof meta>

// After Save → Project.
export const Saved: Story = {}

// A file opened without the pieces the library doesn't have.
export const Skipped: Story = {
  args: { notice: { id: 2, text: 'Opened without 1 piece that isn\'t in the library', color: 'info' } }
}

// A failed autosave, said once until a save lands again.
export const StorageFull: Story = {
  args: { notice: { id: 3, text: 'Couldn\'t save: this browser\'s storage is full. Save the project as a file, or delete projects you don\'t need.', color: 'error' } }
}

// The strip keeps its height with nothing to say.
export const Empty: Story = {
  args: { notice: null }
}
