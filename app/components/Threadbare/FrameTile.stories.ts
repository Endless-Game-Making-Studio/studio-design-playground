import type { Meta, StoryObj } from '@nuxtjs/storybook'
import FrameTile from './FrameTile.vue'

const meta = {
  title: 'Threadbare Tools/FrameTile',
  component: FrameTile,
  tags: ['autodocs'],
  args: { label: '1', state: 'default' }
} satisfies Meta<typeof FrameTile>

export default meta
type Story = StoryObj<typeof meta>

// A stand-in for the frame's thumbnail canvas: a few pixels on white.
const thumbnail = `
  <svg viewBox="0 0 8 8" class="size-16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="4" height="1" fill="#161C2E" />
    <rect x="1" y="2" width="6" height="4" fill="#4697AC" />
    <rect x="2" y="6" width="4" height="1" fill="#161C2E" />
    <rect x="3" y="3" width="1" height="1" fill="#161C2E" />
    <rect x="5" y="3" width="1" height="1" fill="#161C2E" />
  </svg>
`

const actions = `
  <UButton icon="lucide:copy" color="neutral" variant="ghost" aria-label="Duplicate this frame" size="xs" class="tb:size-6" />
  <UButton icon="lucide:trash-2" color="neutral" variant="ghost" aria-label="Delete this frame" size="xs" class="tb:size-6" />
`

const tile = (args: Record<string, unknown>) => ({
  components: { FrameTile },
  setup: () => ({ args }),
  template: `<FrameTile v-bind="args">${thumbnail}<template #actions>${actions}</template></FrameTile>`
})

// A frame that isn't the current one, with onion skinning off.
export const Default: Story = { render: tile }

// The frame on the board: the tint of the tool colour.
export const Selected: Story = { args: { state: 'selected' }, render: tile }

// With onion skinning on, the frame before the current one, in the colour of
// its ghost on the board.
export const Previous: Story = { args: { state: 'previous' }, render: tile }

// And the frame after it.
export const Next: Story = { args: { state: 'next' }, render: tile }

// The dashed tile at the end of the strip that adds a frame.
export const Add: Story = {
  args: { state: 'add', as: 'button' },
  render: args => ({
    components: { FrameTile },
    setup: () => ({ args }),
    template: '<FrameTile v-bind="args" type="button" aria-label="Create a new animation frame"><UIcon name="lucide:plus" class="size-5" /></FrameTile>'
  })
}

// A strip as the Animation drawer shows it: previous, current, next, add.
export const Strip: Story = {
  render: () => ({
    components: { FrameTile },
    template: `
      <div class="flex gap-2.5">
        <FrameTile state="previous" label="1">${thumbnail}<template #actions>${actions}</template></FrameTile>
        <FrameTile state="selected" label="2">${thumbnail}<template #actions>${actions}</template></FrameTile>
        <FrameTile state="next" label="3">${thumbnail}<template #actions>${actions}</template></FrameTile>
        <FrameTile label="4">${thumbnail}<template #actions>${actions}</template></FrameTile>
        <FrameTile state="add" as="button" type="button" aria-label="Create a new animation frame"><UIcon name="lucide:plus" class="size-5" /></FrameTile>
      </div>
    `
  })
}
