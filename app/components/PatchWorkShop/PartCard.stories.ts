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

const pinned = (preview: 'hover' | 'pressed') => (args: Record<string, unknown>) => ({
  components: { PartCard },
  setup: () => ({ args, preview }),
  template: '<PartCard v-bind="args" :data-preview="preview" />'
})

// Hover for the wash, press for the shadow inside, Tab for the focus ring.
export const Default: Story = {}

// The tool-colour wash under the pointer.
export const Hover: Story = { render: pinned('hover') }

// The shadow moves inside while the card is held down.
export const Pressed: Story = { render: pinned('pressed') }

// The focus ring a keyboard user sees after Tab.
export const Focus: Story = {
  play: ({ canvasElement }) => canvasElement.querySelector<HTMLButtonElement>('button')?.focus()
}

// The five parts as "Pick a part" shows them, two columns.
export const AllParts: Story = {
  decorators: [() => ({ template: '<div class="w-[232px]"><story /></div>' })],
  render: () => ({
    components: { PartCard },
    setup: () => ({ parts: libraryParts }),
    template: '<div class="grid grid-cols-2 gap-2"><PartCard v-for="part in parts" :key="part.name" :part="part" /></div>'
  })
}
