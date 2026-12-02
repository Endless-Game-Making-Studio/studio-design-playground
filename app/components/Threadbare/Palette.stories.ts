import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Palette from './Palette.vue'
import { LOOM_COLOURWAYS, tones } from '../../composables/pixelStitch/color'

const meta = {
  title: 'Threadbare Tools/Palette',
  component: Palette,
  tags: ['autodocs'],
  args: {
    ramps: LOOM_COLOURWAYS.map(tones),
    label: 'Loom Colourways',
    toneNames: ['Highlight', 'Colour', 'Shade 1', 'Shade 2'],
    selected: null
  },
  decorators: [() => ({ template: '<div class="w-[296px]"><story /></div>' })]
} satisfies Meta<typeof Palette>

export default meta
type Story = StoryObj<typeof meta>

// Loom Colourways: ten colours, each with its highlight and two shades.
export const Default: Story = {}

// The tone in hand is ringed.
export const Selected: Story = { args: { selected: '#4697AC' } }

// A highlight in hand: the ring works on a light tone too.
export const LightToneSelected: Story = { args: { selected: '#F5EEB9' } }
