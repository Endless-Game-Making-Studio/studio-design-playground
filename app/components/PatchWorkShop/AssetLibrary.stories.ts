import { h } from 'vue'
import type { Meta, StoryObj } from '@nuxtjs/storybook'
import AssetLibrary from './AssetLibrary.vue'
import { usePatchWorkShop } from '../../composables/usePatchWorkShop'
import { providePatchWorkShop } from '../../composables/usePatchWorkShopContext'
import { providePiecePlacing, usePiecePlacing } from '../../composables/patchWorkShop/piecePlacing'

// The library reads the editor from the page's `provide` (it adds layers and
// reads the zoom for the piece it carries), so each story gets a real one, in
// a column the size of the tool's left panel.
const withEditor = () => ({
  setup() {
    const editor = usePatchWorkShop()
    providePatchWorkShop(editor)
    providePiecePlacing(usePiecePlacing(editor.zoom))
  },
  render(this: { $slots: { default?: () => unknown } }) {
    return h('div', { class: 'h-[705px] w-[264px] border-r-2 border-tb-divider bg-tb-panel' }, this.$slots.default?.() as never)
  }
})

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/AssetLibrary',
  component: AssetLibrary,
  tags: ['autodocs'],
  decorators: [withEditor]
} satisfies Meta<typeof AssetLibrary>

export default meta
type Story = StoryObj<typeof meta>

function typeInSearch(root: HTMLElement, text: string) {
  const input = root.querySelector<HTMLInputElement>('input')
  if (!input) return
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function openPart(root: HTMLElement, name: string) {
  const card = [...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim().startsWith(name))
  card?.click()
}

// "Pick a part": the five part cards with their piece counts.
export const AllParts: Story = {}

// Inside Structures: the breadcrumb back to all parts, then one section per
// style. Drag a tile to see it pressed.
export const InsideAPart: Story = {
  play: ({ canvasElement }) => openPart(canvasElement, 'Structures')
}

// Inside Windows, the part the Dragging state is drawn in.
export const InsideWindows: Story = {
  play: ({ canvasElement }) => openPart(canvasElement, 'Windows')
}

// "red" across every part, grouped by part with each count on the right.
export const SearchResults: Story = {
  play: ({ canvasElement }) => typeInSearch(canvasElement, 'red')
}

export const NoResults: Story = {
  play: ({ canvasElement }) => typeInSearch(canvasElement, 'unicorn')
}
