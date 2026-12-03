import type { Meta, StoryObj } from '@nuxtjs/storybook'
import ColorPicker from './ColorPicker.vue'
import { withEditor } from './storyEditor'

const INSPECTOR_WIDTH = 'w-[340px]'

const meta = {
  title: 'Components/PixelStitch/ColorPicker',
  component: ColorPicker,
  tags: ['autodocs'],
  decorators: [withEditor({ width: INSPECTOR_WIDTH })]
} satisfies Meta<typeof ColorPicker>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

// The eyedropper is the one tool that lives in this panel rather than the
// rail, so its selected state is the panel's, not the rail's.
export const EyedropperSelected: Story = {
  decorators: [withEditor({
    width: INSPECTOR_WIDTH,
    seed: (editor) => {
      editor.currentTool.value = 'eyedropper'
      editor.currentColor.value = '#1E00FF'
    }
  })]
}

// A palette tone in hand is ringed in its column, so the artist can see where
// in the ramp they are.
export const PaletteToneSelected: Story = {
  decorators: [withEditor({
    width: INSPECTOR_WIDTH,
    seed: editor => (editor.currentColor.value = '#316A78')
  })]
}

// The brush at half opacity: the current colour sits over the checkerboard,
// and its code stays solid.
export const HalfOpacity: Story = {
  decorators: [withEditor({
    width: INSPECTOR_WIDTH,
    seed: (editor) => {
      editor.currentColor.value = '#E76161'
      editor.brushOpacity.value = 50
    }
  })]
}

// A few colours kept in the squares; the one in hand is ringed.
export const KeptColours: Story = {
  decorators: [withEditor({
    width: INSPECTOR_WIDTH,
    seed: (editor) => {
      editor.keptColors.value = ['#1E00FF', '#FFA200', '#B5D5DE', null, null, null, null, null, null, null]
      editor.currentColor.value = '#FFA200'
    }
  })]
}
