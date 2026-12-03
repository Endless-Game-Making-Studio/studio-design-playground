import type { Meta, StoryObj } from '@nuxtjs/storybook'
import ExportPreview from './ExportPreview.vue'
import { sampleFrame } from './storyFrame'

const meta = {
  title: 'Components/PixelStitch/ExportPreview',
  component: ExportPreview,
  tags: ['autodocs']
} satisfies Meta<typeof ExportPreview>

export default meta
type Story = StoryObj<typeof meta>

// The checkerboard is what stays transparent in the file.
export const Transparent: Story = {
  args: { frame: sampleFrame(), canvasSize: 32 }
}

export const WhiteBackground: Story = {
  args: { frame: sampleFrame(), canvasSize: 32, whiteBackground: true }
}

// The size a sprite sheet's cells use, without a border of their own: the
// sheet's row has one around all of them.
export const SheetCell: Story = {
  args: { frame: sampleFrame(), canvasSize: 32, size: 120, framed: false }
}
