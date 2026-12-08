import type { Meta, StoryObj } from '@nuxtjs/storybook'
import PartCard from './PartCard.vue'
import { libraryParts } from '../../composables/patchWorkShop/library'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/PartCard',
  component: PartCard,
  tags: ['autodocs'],
  args: { part: libraryParts[0]! },
  decorators: [() => ({ template: '<div class="w-[112px]"><story /></div>' })]
} satisfies Meta<typeof PartCard>

export default meta
type Story = StoryObj<typeof meta>

// Hover for the wash, press for the shadow inside, Tab for the focus ring.
export const Default: Story = {}

// The five parts as "Pick a part" shows them, two columns.
export const AllParts: Story = {
  decorators: [() => ({ template: '<div class="w-[232px]"><story /></div>' })],
  render: () => ({
    components: { PartCard },
    setup: () => ({ parts: libraryParts }),
    template: '<div class="grid grid-cols-2 gap-2"><PartCard v-for="part in parts" :key="part.name" :part="part" /></div>'
  })
}
