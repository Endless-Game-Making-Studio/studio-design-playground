import type { Meta, StoryObj } from '@nuxtjs/storybook'
import ExportWindow from './ExportWindow.vue'
import { sampleFrame } from './storyFrame'

const meta = {
  title: 'Components/PixelStitch/ExportWindow',
  component: ExportWindow,
  tags: ['autodocs'],
  parameters: {
    // The window opens into the Threadbare scope around the story and dims
    // the page behind it.
    layout: 'fullscreen'
  },
  render: args => ({
    components: { ExportWindow },
    setup: () => ({ args }),
    // `:open="true"` rather than v-model: a story is a fixed state, and letting
    // it close would leave an empty canvas with nothing to reopen it.
    template: '<div class="h-dvh bg-elevated"><ExportWindow v-bind="args" :open="true" /></div>'
  })
} satisfies Meta<typeof ExportWindow>

export default meta
type Story = StoryObj<typeof meta>

// A new project: ×1, transparent (Figma 1.2 before a scale is picked).
export const Png: Story = {
  args: {
    open: true,
    title: 'Export PNG',
    width: 32,
    height: 32,
    canvasSize: 32,
    frame: sampleFrame()
  }
}

// Figma 1.3: a project that last exported at ×8.
export const PngAtEight: Story = {
  args: { ...Png.args, settings: { scale: 8, whiteBackground: false } }
}

// Figma 2.1: the preview turns white along with the file.
export const PngWhiteBackground: Story = {
  args: { ...Png.args, settings: { scale: 8, whiteBackground: true } }
}

// Figma 1.4: a GIF lists its frames and speed under the output size.
export const Gif: Story = {
  args: { ...Png.args, title: 'Export GIF', settings: { scale: 8, whiteBackground: false } },
  render: args => ({
    components: { ExportWindow },
    setup: () => ({ args }),
    template: `<div class="h-dvh bg-elevated">
      <ExportWindow v-bind="args" :open="true">
        <template #readouts>
          <div class="flex flex-col gap-1.5 text-[13px] text-tb-ink">
            <span class="font-medium">Animation</span>
            <span class="tabular-nums">3 frames · 8 FPS</span>
          </div>
        </template>
      </ExportWindow>
    </div>`
  })
}

// The stacked layout a sprite sheet uses: the size covers the whole grid.
export const Stacked: Story = {
  args: { ...Png.args, title: 'Export sprite sheet', width: 96, height: 32, layout: 'stacked' }
}
