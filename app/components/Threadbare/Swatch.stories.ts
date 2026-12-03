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

export const Empty: Story = { args: { color: null } }

export const Filled: Story = {}

export const Selected: Story = { args: { selected: true } }

// A colour painted below full opacity, over the board's checkerboard.
export const SeeThrough: Story = { args: { color: '#E76161', alpha: 0.5 } }

export const DropTarget: Story = { args: { color: null, dropTarget: true } }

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
          :aria-label="color ?? 'Keep current colour here'"
        />
      </div>
    `
  })
}
