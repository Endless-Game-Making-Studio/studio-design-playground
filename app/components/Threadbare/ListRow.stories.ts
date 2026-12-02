import type { Meta, StoryObj } from '@nuxtjs/storybook'
import ListRow from './ListRow.vue'

const meta = {
  title: 'Threadbare Tools/ListRow',
  component: ListRow,
  tags: ['autodocs'],
  args: { label: 'Button', selected: false }
} satisfies Meta<typeof ListRow>

export default meta
type Story = StoryObj<typeof meta>

const layerRow = (args: Record<string, unknown>) => ({
  components: { ListRow },
  setup: () => ({ args }),
  template: `
    <div class="w-[296px]">
      <ListRow v-bind="args">
        <template #leading>
          <UIcon name="lucide:grip-vertical" class="size-4 shrink-0" />
        </template>
        <template #trailing>
          <UButton icon="lucide:eye" color="neutral" variant="ghost" size="xs" aria-label="Hide" />
          <UButton icon="lucide:trash-2" color="neutral" variant="ghost" size="xs" aria-label="Delete" />
        </template>
      </ListRow>
    </div>
  `
})

// A layer, as in the Layers panel: handle, name, actions.
export const Layer: Story = { render: layerRow }

// The layer being drawn on.
export const Selected: Story = { args: { label: 'Thread', selected: true }, render: layerRow }

// A project on the start screen: the name and its size.
export const Project: Story = {
  args: { label: 'BobbleBleat', meta: '64 × 64' },
  render: args => ({
    components: { ListRow },
    setup: () => ({ args }),
    template: '<div class="w-[420px]"><ListRow v-bind="args" as="button" type="button" /></div>'
  })
}

// A name too long for the row is cut off.
export const LongName: Story = {
  args: { label: 'Forest tileset — autumn variant with mushrooms' },
  render: layerRow
}

// The rows of a list together, one selected.
export const List: Story = {
  render: () => ({
    components: { ListRow },
    template: `
      <div class="flex w-[296px] flex-col gap-2">
        <ListRow label="Thread" selected />
        <ListRow label="Button" />
        <ListRow label="Background" />
      </div>
    `
  })
}
