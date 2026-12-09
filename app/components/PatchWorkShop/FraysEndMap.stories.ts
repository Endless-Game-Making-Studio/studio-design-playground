import type { Meta, StoryObj } from '@nuxtjs/storybook'
import FraysEndMap from './FraysEndMap.vue'
import { storyHouses } from './storyTown'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/FraysEndMap',
  component: FraysEndMap,
  tags: ['autodocs'],
  args: { sprites: storyHouses(6, index => index === 5) },
  decorators: [() => ({ template: '<div class="flex h-[560px] w-[900px] flex-col"><story /></div>' })]
} satisfies Meta<typeof FraysEndMap>

export default meta
type Story = StoryObj<typeof meta>

// Fitted to the box; the last house is yours and takes focus.
export const Houses: Story = {}

// The map alone.
export const Empty: Story = {
  args: { sprites: [] }
}
