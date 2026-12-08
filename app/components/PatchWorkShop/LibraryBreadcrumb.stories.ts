import type { Meta, StoryObj } from '@nuxtjs/storybook'
import LibraryBreadcrumb from './LibraryBreadcrumb.vue'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/LibraryBreadcrumb',
  component: LibraryBreadcrumb,
  tags: ['autodocs'],
  args: { part: 'Windows', count: 70 },
  decorators: [() => ({ template: '<div class="w-[232px]"><story /></div>' })]
} satisfies Meta<typeof LibraryBreadcrumb>

export default meta
type Story = StoryObj<typeof meta>

// Hover "All parts" for the wash; Tab to it for the focus ring.
export const Default: Story = {}

// After Tab: the focus ring on "All parts".
export const Focus: Story = {
  play: ({ canvasElement }) => canvasElement.querySelector<HTMLButtonElement>('button')?.focus()
}

// The longest part name with a two-digit count.
export const Decorations: Story = { args: { part: 'Decorations', count: 93 } }
