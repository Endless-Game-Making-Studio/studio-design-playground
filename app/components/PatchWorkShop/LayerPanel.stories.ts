import type { Meta, StoryObj } from '@nuxtjs/storybook'
import LayerPanel from './LayerPanel.vue'
import { buildCottage, withEditor } from './storyEditor'

const PANEL = { width: 'w-[328px]', height: 'h-[420px]' }

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/LayerPanel',
  component: LayerPanel,
  tags: ['autodocs'],
  decorators: [withEditor({ ...PANEL, seed: buildCottage })]
} satisfies Meta<typeof LayerPanel>

export default meta
type Story = StoryObj<typeof meta>

// Topmost first; the last piece placed is selected.
export const Stack: Story = {}

// Clear all is disabled and the empty line shows.
export const Empty: Story = {
  decorators: [withEditor(PANEL)]
}

// A hidden layer at 45%, a locked one with its lock tinted, and a faded one
// with its opacity pill.
export const HiddenLockedFaded: Story = {
  decorators: [withEditor({
    ...PANEL,
    seed: (editor) => {
      buildCottage(editor)
      const [house, door, chimney] = editor.layers.value
      editor.toggleLayerVisible(chimney!.id)
      editor.toggleLayerLocked(door!.id)
      editor.setLayerOpacityLive(house!.id, 0.5)
    }
  })]
}
