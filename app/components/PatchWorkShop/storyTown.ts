import { h } from 'vue'
import type { FraysEndAdapter, FraysEndSprite } from '../../composables/patchWorkShop/fraysEnd'
import { createMemoryFraysEnd } from '../../composables/patchWorkShop/fraysEndLocal'
import { provideFraysEnd } from '../../composables/patchWorkShop/useFraysEnd'

const HOUSES = ['patchwork-hut-green', 'patchwork-hut-rainbow', 'birdhouse-blue', 'birdhouse-red']

/** Houses from the library's art, spread over the map, for stories only. */
export function storyHouses(count: number, mine: (index: number) => boolean): FraysEndSprite[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `story-${index}`,
    imageUrl: `/assets/patchworkshop/${HOUSES[index % HOUSES.length]}.png`,
    position: { x: ((index % 4) - 1.5) * 320, y: (Math.floor(index / 4) - 1) * 300 },
    mine: mine(index)
  }))
}

/**
 * A town that lives only in the story, as a shared server would answer one:
 * other people's houses come back marked as not yours. Nothing is written.
 */
export function storyTown(sprites: FraysEndSprite[]): FraysEndAdapter {
  let list = sprites.map(sprite => ({ ...sprite, position: { ...sprite.position } }))
  const local = createMemoryFraysEnd()
  return {
    verifyAccessCode: local.verifyAccessCode,
    uploadSprite: local.uploadSprite,
    async listSprites() {
      return list.map(sprite => ({ ...sprite, position: { ...sprite.position } }))
    },
    async moveSprite(id, position) {
      list = list.map(sprite => sprite.id === id ? { ...sprite, position } : sprite)
    },
    async clearSprites(code) {
      const cleared = await local.clearSprites(code)
      if (cleared) list = []
      return cleared
    }
  }
}

/** Provides a story town to the screen below, in a box of the given size. */
export function withTown(adapter: FraysEndAdapter, box = 'h-[720px] w-[1200px]') {
  return () => ({
    setup() {
      provideFraysEnd(adapter)
    },
    render(this: { $slots: { default?: () => unknown } }) {
      return h('div', { class: ['flex flex-col', box] }, this.$slots.default?.() as never)
    }
  })
}
