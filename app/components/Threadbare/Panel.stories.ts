import type { Meta, StoryObj } from '@nuxtjs/storybook'
import Panel from './Panel.vue'
import PanelHeader from './PanelHeader.vue'

const meta = {
  title: 'Threadbare Tools/Panel',
  component: Panel,
  tags: ['autodocs'],
  args: { edge: 'left' }
} satisfies Meta<typeof Panel>

export default meta
type Story = StoryObj<typeof meta>

// A side panel on the right of the stage: its divider faces left. Two blocks,
// each with a header, the second with an action.
export const SidePanel: Story = {
  render: args => ({
    components: { Panel, PanelHeader },
    setup: () => ({ args }),
    template: `
      <div class="flex h-[420px] bg-tb-stage">
        <div class="grow" />
        <Panel v-bind="args" class="flex w-[328px] flex-col gap-4 p-4">
          <PanelHeader title="Colour" />
          <p class="text-[13px] text-tb-muted">The panel's content is the caller's.</p>
          <div class="h-0.5 bg-tb-divider" />
          <PanelHeader title="Layers">
            <template #action>
              <UButton icon="lucide:plus" label="Add" color="neutral" size="sm" />
            </template>
          </PanelHeader>
        </Panel>
      </div>
    `
  })
}

// The bar under the stage: the divider faces up.
export const BottomBar: Story = {
  args: { edge: 'top' },
  render: args => ({
    components: { Panel, PanelHeader },
    setup: () => ({ args }),
    template: `
      <div class="flex h-[200px] w-[900px] flex-col bg-tb-stage">
        <div class="grow" />
        <Panel v-bind="args" class="flex items-center gap-3 p-4">
          <UButton icon="lucide:play" color="neutral" aria-label="Open the animation" />
          <PanelHeader title="Animation" :level="3" />
          <span class="text-[13px] text-tb-muted">1 frame</span>
        </Panel>
      </div>
    `
  })
}
