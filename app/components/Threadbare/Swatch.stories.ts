import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Swatch from './Swatch.vue'

const meta = {
  title: 'Threadbare Tools/Swatch',
  component: Swatch,
  tags: ['autodocs'],
  args: { color: '#4697AC' }
} satisfies Meta<typeof Swatch>

export default meta
type Story = StoryObj<typeof meta>

// A square with nothing kept in it yet.
export const Empty: Story = { args: { color: null } }

// A kept colour.
export const Filled: Story = {}

// The kept colour is the one in hand.
export const Selected: Story = { args: { selected: true } }

// A colour is being dragged over the square and lands here if dropped.
export const DropTarget: Story = { args: { color: null, dropTarget: true } }

// The ten squares under the palette, a few kept, one ringed, one under a drag.
export const Squares: Story = {
  render: () => ({
    components: { Swatch },
    setup: () => ({
      squares: ['#4697AC', '#E5D550', '#20444D', null, null, null, null, null, null, null]
    }),
    template: `
      <div class="flex w-[296px] gap-1">
        <Swatch
          v-for="(color, slot) in squares"
          :key="slot"
          :color="color"
          :selected="slot === 0"
          :drop-target="slot === 3"
          :aria-label="color ?? 'Empty square'"
        />
      </div>
    `
  })
}
