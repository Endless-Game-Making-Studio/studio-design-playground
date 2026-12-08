import type { Meta, StoryObj } from '@nuxtjs/storybook'
import FraysEnd from './FraysEnd.vue'
import { storyHouses, storyTown, withTown } from './storyTown'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/FraysEnd',
  component: FraysEnd,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' }
} satisfies Meta<typeof FraysEnd>

export default meta
type Story = StoryObj<typeof meta>

// Right after Add to Fray's End: your house in the middle of the map.
export const YourHouse: Story = {
  decorators: [withTown(storyTown(storyHouses(1, () => true)))]
}

// As the shared town will look (Figma 6029:5655): other people's houses stay
// put, only the last one is yours to move.
export const Shared: Story = {
  decorators: [withTown(storyTown(storyHouses(12, index => index === 11)))]
}

// Nobody has added a house yet, or the map was just cleared.
export const Empty: Story = {
  decorators: [withTown(storyTown([]))]
}

// The bar folds its labels into icons on a phone.
export const Phone: Story = {
  decorators: [withTown(storyTown(storyHouses(3, () => true)), 'h-[720px] w-[390px]')]
}
