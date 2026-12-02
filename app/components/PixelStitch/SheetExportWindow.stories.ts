import type { Meta, StoryObj } from '@nuxtjs/storybook'
import SheetExportWindow from './SheetExportWindow.vue'
import { sampleFrame } from './storyFrame'

const meta = {
  title: 'Components/PixelStitch/SheetExportWindow',
  component: SheetExportWindow,
  tags: ['autodocs'],
  parameters: {
    // The window opens into the Threadbare scope around the story and dims
    // the page behind it.
    layout: 'fullscreen'
  },
  render: args => ({
    components: { SheetExportWindow },
    setup: () => ({ args }),
    // `:open="true"` rather than v-model: a story is a fixed state, and letting
    // it close would leave an empty canvas with nothing to reopen it.
    template: '<div class="h-dvh bg-elevated"><SheetExportWindow v-bind="args" :open="true" /></div>'
  })
} satisfies Meta<typeof SheetExportWindow>

export default meta
type Story = StoryObj<typeof meta>

// Three frames on the default four columns: the fourth cell shows empty,
// as it will be on the sheet.
export const ThreeFrames: Story = {
  args: {
    open: true,
    frames: [sampleFrame(), sampleFrame(), sampleFrame()],
    canvasSize: 32
  }
}

// Figma 1.6's scale, on white: the empty cell turns white with the rest.
export const AtEightOnWhite: Story = {
  args: { ...ThreeFrames.args, settings: { scale: 8, whiteBackground: true } }
}

// Enough frames for a second row of smaller cells.
export const TwoRows: Story = {
  args: { ...ThreeFrames.args, frames: Array.from({ length: 7 }, sampleFrame) }
}
