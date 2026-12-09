import type { Meta, StoryObj } from '@nuxtjs/storybook'
import ProjectThumbnail from './ProjectThumbnail.vue'
import type { PatchWorkShopProjectData, StoredLayer } from '../../composables/patchWorkShop/types'

function layer(id: string, assetId: string, name: string, x: number, y: number): StoredLayer {
  return { id, assetId, name, visible: true, opacity: 1, locked: false, position: { x, y } }
}

// The house the Figma screens show: a house, a door, a chimney and a window.
const cottage: PatchWorkShopProjectData = {
  version: 1,
  canvasSize: 256,
  layers: [
    layer('a', 'p1-3', 'Blue House', 0, 0),
    layer('b', 'dwr-2', 'Blue Door', 0, 40),
    layer('c', 'cwsb-3', 'Red Chimney', 40, -60),
    layer('d', 'wrc-1', 'Yellow Window', -24, -12)
  ]
}

const meta = {
  title: 'Threadbare Tools/PatchWorkShop/ProjectThumbnail',
  component: ProjectThumbnail,
  tags: ['autodocs'],
  decorators: [() => ({ template: '<div class="threadbare light p-4"><story /></div>' })],
  args: { data: cottage }
} satisfies Meta<typeof ProjectThumbnail>

export default meta
type Story = StoryObj<typeof meta>

// The whole composition drawn at 28 px.
export const Composition: Story = {}

// A project with no layers yet: the empty box.
export const Empty: Story = {
  args: { data: { version: 1, canvasSize: 256, layers: [] } }
}

// Not loaded (or unreadable): also the empty box.
export const NoData: Story = {
  args: { data: null }
}
