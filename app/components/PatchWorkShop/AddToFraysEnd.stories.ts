import type { Meta, StoryObj } from '@nuxtjs/storybook'
import AddToFraysEnd from './AddToFraysEnd.vue'
import { buildCottage, withEditor } from './storyEditor'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/AddToFraysEnd',
  component: AddToFraysEnd,
  tags: ['autodocs'],
  decorators: [withEditor({ width: 'w-[240px]', seed: buildCottage })]
} satisfies Meta<typeof AddToFraysEnd>

export default meta
type Story = StoryObj<typeof meta>

// The button in the action bar; it opens the access code window.
export const WithAHouse: Story = {}

// Nothing renders while the board is empty.
export const EmptyBoard: Story = {
  decorators: [withEditor({ width: 'w-[240px]' })]
}
