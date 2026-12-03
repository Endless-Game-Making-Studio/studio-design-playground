import type { Meta, StoryObj } from '@nuxtjs/storybook'
import type { Frame } from '../../composables/pixelStitch/types'
import { createFrame } from '../../composables/pixelStitch/project'
import ImportSizeWindow from './ImportSizeWindow.vue'

// The same button drawn at two board sizes, the way the import would
// rasterise one image for each preview.
function button(size: number): Frame {
  const frame = createFrame(size, size)
  const data = frame.layers[0]!.data
  const centre = (size - 1) / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - centre, y - centre) / (size / 2)
      if (distance > 0.8) continue
      const hole = Math.abs(Math.abs(x - centre) - size * 0.12) < size * 0.05
        && Math.abs(Math.abs(y - centre) - size * 0.12) < size * 0.05
      data[y]![x] = distance > 0.7 || hole ? '#161C2E' : y < centre - size * 0.2 ? '#7FB8C6' : '#3B8EA5'
    }
  }
  return frame
}

const meta = {
  title: 'Components/PixelStitch/ImportSizeWindow',
  component: ImportSizeWindow,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen'
  },
  render: args => ({
    components: { ImportSizeWindow },
    setup: () => ({ args }),
    // A fixed state, like the other window stories: letting it close would
    // leave nothing to reopen it.
    template: '<div class="h-dvh bg-elevated"><ImportSizeWindow v-bind="args" :open="true" /></div>'
  })
} satisfies Meta<typeof ImportSizeWindow>

export default meta
type Story = StoryObj<typeof meta>

// Figma 8.1: a 64 × 64 image picked while a 32 × 32 board is open.
export const BiggerImage: Story = {
  args: {
    open: true,
    fileName: 'button-64.png',
    imageSize: 64,
    imageFrame: button(64),
    boardSize: 32,
    boardFrame: button(32)
  }
}

// Smaller images qualify too: a 16 × 16 icon into a 64 × 64 board.
export const SmallerImage: Story = {
  args: {
    open: true,
    fileName: 'icon.png',
    imageSize: 16,
    imageFrame: button(16),
    boardSize: 64,
    boardFrame: button(64)
  }
}
