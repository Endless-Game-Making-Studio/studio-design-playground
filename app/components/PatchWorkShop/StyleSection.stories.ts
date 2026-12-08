import type { Meta, StoryObj } from '@nuxtjs/storybook'
import StyleSection from './StyleSection.vue'
import AssetTile from './AssetTile.vue'
import { libraryParts, searchLibrary } from '../../composables/patchWorkShop/library'

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/StyleSection',
  component: StyleSection,
  tags: ['autodocs'],
  args: { label: 'Wood Round Closed' },
  decorators: [() => ({ template: '<div class="w-[232px]"><story /></div>' })]
} satisfies Meta<typeof StyleSection>

export default meta
type Story = StoryObj<typeof meta>

const withTiles = (pieces: unknown[]) => (args: Record<string, unknown>) => ({
  components: { StyleSection, AssetTile },
  setup: () => ({ args, pieces }),
  template: '<StyleSection v-bind="args"><AssetTile v-for="piece in pieces" :key="piece.id" :asset="piece" /></StyleSection>'
})

// A style inside a part: its label and its pieces, no count.
export const Style: Story = {
  render: withTiles(libraryParts.find(part => part.name === 'Windows')!.styles[0]!.pieces)
}

// A part's search results ("red"): the count on the right.
export const SearchGroup: Story = {
  args: { label: 'Structures', count: searchLibrary('red')[0]!.pieces.length },
  render: withTiles(searchLibrary('red')[0]!.pieces)
}
