import type { Meta, StoryObj } from '@nuxtjs/storybook'
import { ref } from 'vue'
import SizeCard from './SizeCard.vue'
import SizePreview from '../PixelStitch/SizePreview.vue'

const meta = {
  title: 'Threadbare Tools/SizeCard',
  component: SizeCard,
  tags: ['autodocs'],
  args: { label: '32×32', hint: 'Characters and props', selected: false }
} satisfies Meta<typeof SizeCard>

export default meta
type Story = StoryObj<typeof meta>

const card = (args: Record<string, unknown>) => ({
  components: { SizeCard, SizePreview },
  setup: () => ({ args }),
  template: `
    <div class="w-[165px]">
      <SizeCard v-bind="args">
        <template #preview>
          <SizePreview :size="32" class="size-14" />
        </template>
      </SizeCard>
    </div>
  `
})

// A size that isn't chosen. Hover shows the wash of the tool colour.
export const Default: Story = { render: card }

// The chosen size: the tool colour as a tint and the stitch in the tool colour.
export const Selected: Story = { args: { selected: true }, render: card }

// The size a new project starts with carries a tag.
export const WithBadge: Story = { args: { badge: 'Default', selected: true }, render: card }

// The four sizes as the start screen shows them, one chosen. Click to choose.
export const Sizes: Story = {
  render: () => ({
    components: { SizeCard, SizePreview },
    setup() {
      const sizes = [
        { size: 16, hint: 'Tiny icons and items' },
        { size: 32, hint: 'Characters and props' },
        { size: 64, hint: 'Detailed sprites' },
        { size: 128, hint: 'Big art and scenes' }
      ]
      const chosen = ref(32)
      return { sizes, chosen }
    },
    template: `
      <div class="grid w-[696px] grid-cols-4 gap-3">
        <SizeCard
          v-for="item in sizes"
          :key="item.size"
          as="button"
          type="button"
          :label="item.size + '×' + item.size"
          :hint="item.hint"
          :badge="item.size === 32 ? 'Default' : undefined"
          :selected="chosen === item.size"
          :aria-pressed="chosen === item.size"
          class="cursor-pointer"
          @click="chosen = item.size"
        >
          <template #preview>
            <SizePreview :size="item.size" class="size-14" />
          </template>
        </SizeCard>
      </div>
    `
  })
}
