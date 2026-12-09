import { h } from 'vue'
import { usePatchWorkShop } from '../../composables/usePatchWorkShop'
import { providePatchWorkShop } from '../../composables/usePatchWorkShopContext'
import type { PatchWorkShopEditor } from '../../composables/usePatchWorkShopContext'
import { sampleAssets } from '../../composables/patchWorkShop/assets'
import { providePiecePlacing, usePiecePlacing } from '../../composables/patchWorkShop/piecePlacing'

/**
 * PatchWorkShop's panels read the editor from the workspace's `provide`, so
 * none of them render standalone. This builds a real editor for a story and
 * provides it, optionally placing pieces first.
 */
export function withEditor(options: { width?: string, height?: string, seed?: (editor: PatchWorkShopEditor) => void } = {}) {
  return () => ({
    setup() {
      const editor = usePatchWorkShop()
      options.seed?.(editor)
      providePatchWorkShop(editor)
      providePiecePlacing(usePiecePlacing(editor.zoom))
    },
    render(this: { $slots: { default?: () => unknown } }) {
      return h('div', { class: ['flex flex-col', options.width ?? 'w-[900px]', options.height ?? ''] }, this.$slots.default?.() as never)
    }
  })
}

/** Places pieces by name, bottom first, at offsets from the board's centre. */
export function placeByName(editor: PatchWorkShopEditor, pieces: [name: string, x: number, y: number][]) {
  for (const [name, x, y] of pieces) {
    const asset = sampleAssets.find(candidate => candidate.name === name)
    if (asset) editor.addLayer(asset, { x, y })
  }
}

/** The house the Figma screens show: a house, a door, a chimney and a window. */
export function buildCottage(editor: PatchWorkShopEditor) {
  placeByName(editor, [['Blue House', 0, 0], ['Blue Door', 0, 40], ['Red Chimney', 40, -60], ['Yellow Window', -24, -12]])
}
