import type { Meta, StoryObj } from '@nuxtjs/storybook'
import HoldToConfirm from './HoldToConfirm.vue'

const meta = {
  title: 'Components/HoldToConfirm',
  component: HoldToConfirm,
  tags: ['autodocs'],
  args: {
    label: 'Delete frame'
  }
} satisfies Meta<typeof HoldToConfirm>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}

// Leave the pointer down so the story captures the in-progress outline.
export const MidHold: Story = {
  play: async ({ canvasElement }) => {
    const button = canvasElement.querySelector('button')!
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    await new Promise(resolve => setTimeout(resolve, 500))
  }
}

// The completed state stays visible until release, which also makes the action
// threshold inspectable without a separate visual-only component API.
export const Completed: Story = {
  play: async ({ canvasElement }) => {
    const button = canvasElement.querySelector('button')!
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    await new Promise(resolve => setTimeout(resolve, 1100))
  }
}

// A press let go before 300 ms: the button nudges, a fifth of the outline
// flashes and drains, and the bubble says to hold. Nothing is confirmed.
export const ShortPressHint: Story = {
  play: async ({ canvasElement }) => {
    const button = canvasElement.querySelector('button')!
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    await new Promise(resolve => setTimeout(resolve, 60))
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }))
  }
}

// The hint names the verb, so a control that empties something says "clear".
export const ShortPressHintClear: Story = {
  args: { label: 'Clear all', action: 'clear', showLabel: true },
  play: ShortPressHint.play
}
