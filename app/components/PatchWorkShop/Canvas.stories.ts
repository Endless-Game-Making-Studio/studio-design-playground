import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Canvas from './Canvas.vue'
import Stage from '../Threadbare/Stage.vue'
import { buildCottage, withEditor } from './storyEditor'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/Canvas',
  component: Canvas,
  tags: ['autodocs'],
  decorators: [withEditor({ height: 'h-[720px]', seed: buildCottage })],
  render: () => ({
    components: { Canvas, Stage },
    template: '<Stage class="h-full"><Canvas /></Stage>'
  })
} satisfies Meta<typeof Canvas>

export default meta
type Story = StoryObj<typeof meta>

// The window, last placed, is selected: the outline hugs its visible pixels,
// not the transparent margin of its image.
export const Composition: Story = {}

// No layers: the checkerboard alone, and the size line says so.
export const Empty: Story = {
  decorators: [withEditor({ height: 'h-[720px]' })]
}

// At 100% the board is as big as the 1× PNG.
export const AtHundredPercent: Story = {
  decorators: [withEditor({
    height: 'h-[720px]',
    seed: (editor) => {
      buildCottage(editor)
      editor.setZoom(1)
    }
  })]
}
