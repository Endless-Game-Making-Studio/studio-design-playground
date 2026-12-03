import type { Meta, StoryObj } from '@nuxtjs/storybook'
import SpriteSheetModal from './SpriteSheetModal.vue'

const meta = {
  title: 'Components/PixelStitch/SpriteSheetModal',
  component: SpriteSheetModal,
  tags: ['autodocs'],
  parameters: {
    // The modal opens into the Threadbare scope around the story and dims
    // the page behind it.
    layout: 'fullscreen'
  },
  render: args => ({
    components: { SpriteSheetModal },
    setup: () => ({ args }),
    // `:open="true"` rather than v-model: a story is a fixed state, and letting
    // it close would leave an empty canvas with nothing to reopen it.
    template: '<div class="h-dvh bg-elevated"><SpriteSheetModal v-bind="args" :open="true" /></div>'
  })
} satisfies Meta<typeof SpriteSheetModal>

export default meta
type Story = StoryObj<typeof meta>

// A file picker, the columns and rows to slice it by, and the confirm button
// disabled until a file is chosen: the grid alone can't slice anything. The
// export has its own window (SheetExportWindow).
export const Import: Story = {
  args: {
    open: true,
    frameCount: 1
  }
}
