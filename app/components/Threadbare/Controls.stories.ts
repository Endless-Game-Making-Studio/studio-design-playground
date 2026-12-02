import type { Meta, StoryObj } from '@nuxtjs/storybook'

// Not a component of its own: the platform's Nuxt UI controls as they look
// inside a Threadbare tool, through the theme in app/theme/threadbare.
const meta = {
  title: 'Threadbare Tools/Nuxt UI controls',
  tags: ['autodocs']
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

// Neutral and primary buttons in each state. Hover and press them to see the
// wash and the pressed shadow; Tab to see the focus ring.
export const Buttons: Story = {
  render: () => ({
    template: `
      <div class="flex flex-col gap-5">
        <div class="flex items-center gap-3">
          <UButton icon="lucide:download" trailing-icon="lucide:chevron-down" label="Import" color="neutral" variant="outline" />
          <UButton icon="lucide:upload" trailing-icon="lucide:chevron-down" label="Save" />
          <UButton icon="lucide:plus" label="Add" color="neutral" size="sm" />
          <UButton label="Selected" color="primary" variant="soft" />
          <UButton icon="lucide:play" color="neutral" aria-label="Play" />
          <UButton icon="lucide:x" color="neutral" variant="ghost" size="xs" aria-label="Close" />
        </div>
        <div class="flex items-center gap-3">
          <UButton icon="lucide:download" label="Disabled" color="neutral" variant="outline" disabled />
          <UButton icon="lucide:upload" label="Disabled" disabled />
        </div>
        <div class="flex items-center gap-3">
          <UFieldGroup>
            <UButton icon="lucide:undo-2" label="Undo" color="neutral" variant="ghost" />
            <UButton icon="lucide:redo-2" label="Redo" color="neutral" variant="ghost" />
          </UFieldGroup>
          <UFieldGroup>
            <UButton icon="lucide:minus" color="neutral" variant="ghost" aria-label="Zoom out" />
            <UButton label="100%" trailing-icon="lucide:chevron-down" color="neutral" variant="ghost" />
            <UButton icon="lucide:plus" color="neutral" variant="ghost" aria-label="Zoom in" />
          </UFieldGroup>
        </div>
      </div>
    `
  })
}

export const Fields: Story = {
  render: () => ({
    template: `
      <div class="flex w-[320px] flex-col gap-4">
        <UInput model-value="#4697AC" aria-label="Hex" class="w-[92px]" />
        <UInput placeholder="Name your project" aria-label="Name" />
        <UInput model-value="Disabled" aria-label="Disabled" disabled />
        <USelect :items="['PNG', 'GIF', 'Sprite sheet']" model-value="PNG" aria-label="Format" />
      </div>
    `
  })
}

// The menu opens over the story; its content is drawn inside the tool's root.
export const Menu: Story = {
  render: () => ({
    setup: () => ({
      items: [
        { label: 'Project', icon: 'lucide:folder' },
        { label: 'PNG', icon: 'lucide:image' },
        { label: 'GIF', icon: 'lucide:play' },
        { label: 'Sprite sheet', icon: 'lucide:grid-2x2' }
      ]
    }),
    template: `
      <div class="h-[260px]">
        <UDropdownMenu :items="items" :default-open="true" :modal="false" :content="{ align: 'start' }" :ui="{ content: 'w-[280px]' }">
          <UButton icon="lucide:upload" trailing-icon="lucide:chevron-down" label="Save" />
        </UDropdownMenu>
      </div>
    `
  })
}

export const Tooltip: Story = {
  render: () => ({
    template: `
      <div class="p-8">
        <UTooltip text="Zoom in" :default-open="true">
          <UButton icon="lucide:plus" color="neutral" aria-label="Zoom in" />
        </UTooltip>
      </div>
    `
  })
}
