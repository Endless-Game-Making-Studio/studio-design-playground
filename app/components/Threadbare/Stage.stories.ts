import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Stage from './Stage.vue'

const meta = {
  title: 'Threadbare Tools/Stage',
  component: Stage,
  tags: ['autodocs']
} satisfies Meta<typeof Stage>

export default meta
type Story = StoryObj<typeof meta>

// The knit ground with a board on it, framed by its ink edge and the patch
// stitch.
export const WithBoard: Story = {
  render: () => ({
    components: { Stage },
    template: `
      <div class="flex h-[560px] w-[900px]">
        <Stage>
          <div class="grid flex-1 place-items-center">
            <div class="patch-stitch size-[384px] bg-white bg-[conic-gradient(#e2e8f0_25%,white_0_50%,#e2e8f0_0_75%,white_0)] bg-size-[32px_32px]" />
          </div>
        </Stage>
      </div>
    `
  })
}

// The ground alone.
export const Empty: Story = {
  render: () => ({
    components: { Stage },
    template: '<div class="flex h-[320px] w-[600px]"><Stage /></div>'
  })
}
