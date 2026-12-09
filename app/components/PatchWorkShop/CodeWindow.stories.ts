import type { Meta, StoryObj } from '@nuxtjs/storybook'
import CodeWindow from './CodeWindow.vue'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/CodeWindow',
  component: CodeWindow,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {
    open: true,
    title: 'Access code',
    description: 'Enter the code your group leader gave you to place your house in Fray\'s End.',
    placeholder: 'Access code',
    confirmLabel: 'Enter Fray\'s End'
  },
  // A fixed state, like the other window stories: letting it close would
  // leave nothing to reopen it.
  render: args => ({
    components: { CodeWindow },
    setup: () => ({ args }),
    template: '<div class="h-dvh"><CodeWindow v-bind="args" :open="true" /></div>'
  })
} satisfies Meta<typeof CodeWindow>

export default meta
type Story = StoryObj<typeof meta>

// Add to Fray's End, before anything is typed (Figma 6029:5446).
export const AccessCode: Story = {}

// After a code that didn't work.
export const WrongCode: Story = {
  args: { error: 'That code didn\'t work. Check it with your group leader.' }
}

// While the house is added.
export const Adding: Story = {
  args: { loading: true }
}

// Clear the map on the town page.
export const AdminClear: Story = {
  args: {
    title: 'Clear the map',
    description: 'This takes every house off Fray\'s End. Enter the admin code to go on.',
    placeholder: 'Admin code',
    confirmLabel: 'Clear the map',
    color: 'error'
  }
}
