import type { Meta, StoryObj } from '@nuxtjs/storybook'
import AssetTile from './AssetTile.vue'
import { sampleAssets } from '../../composables/patchWorkShop/assets'

const asset = (id: string) => sampleAssets.find(candidate => candidate.id === id)!

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/AssetTile',
  component: AssetTile,
  tags: ['autodocs'],
  args: { asset: asset('wrc-1'), pressed: false },
  decorators: [() => ({ template: '<div class="w-[72px]"><story /></div>' })]
} satisfies Meta<typeof AssetTile>

export default meta
type Story = StoryObj<typeof meta>

// Hover for the wash, the stitch and the name underneath; press for the
// shadow inside; Tab for the focus ring.
export const Default: Story = {}

// Under the pointer: the wash, the stitch and the piece's name underneath.
export const Hover: Story = {
  render: args => ({
    components: { AssetTile },
    setup: () => ({ args }),
    template: '<AssetTile v-bind="args" data-preview="hover" />'
  }),
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
  }
}

// The piece being dragged to the board.
export const Pressed: Story = { args: { pressed: true } }

// After Tab: the focus ring, the stitch, and the name underneath.
export const Focus: Story = {
  play: ({ canvasElement }) => canvasElement.querySelector<HTMLButtonElement>('button')?.focus()
}

// A house: 256 px art drawn down into the same 64 px.
export const LargeArt: Story = { args: { asset: asset('p1-5') } }

// Three columns of 72 px tiles, as a style section lays them out.
export const Grid: Story = {
  decorators: [() => ({ template: '<div class="w-[232px]"><story /></div>' })],
  render: () => ({
    components: { AssetTile },
    setup: () => ({ pieces: sampleAssets.filter(piece => piece.subcategory === 'Wood Round Closed'), pressedId: 'wrc-1' }),
    template: '<div class="grid grid-cols-3 gap-2"><AssetTile v-for="piece in pieces" :key="piece.id" :asset="piece" :pressed="piece.id === pressedId" /></div>'
  })
}
