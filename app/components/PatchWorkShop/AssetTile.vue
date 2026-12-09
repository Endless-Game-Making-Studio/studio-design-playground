<script setup lang="ts">
import type { LibraryAsset } from '~/composables/patchWorkShop/types'

/**
 * One piece of the asset library: its art in a 72 px sewn tile, its name in a
 * tooltip underneath. The tile only draws; adding the piece on click or drag
 * is the caller's, through its listeners. Hover is a wash of the tool colour
 * with the stitch; pressed (also while the piece is being dragged) moves the
 * shadow inside.
 */
defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  asset: LibraryAsset
  /** Drawn pressed while the builder drags this piece to the board. */
  pressed?: boolean
}>(), {
  pressed: false
})

const { t } = useI18n()
</script>

<template>
  <UTooltip :text="asset.name" :content="{ side: 'bottom' }">
    <!-- Raw button, not UButton: the tile is art, not a labelled control.
         `data-vaul-no-drag` keeps the bottom sheet still while a piece is
         carried out of it. `data-preview="hover"` repeats the hover look so
         Storybook can pin it; a story can't force `:hover`. -->
    <button
      v-bind="$attrs"
      type="button"
      data-vaul-no-drag
      class="stitch relative grid aspect-square w-full cursor-pointer place-items-center rounded-[6px] border-2 border-tb-ink p-0.5 text-tb-ink transition-[background-color,box-shadow] select-none [-webkit-touch-callout:none] [--tb-stitch-color:var(--tb-stitch-dark)] [--tw-border-style:var(--tb-outline-style)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tb-focus focus-visible:before:block"
      :class="pressed
        ? 'bg-tb-hover shadow-[inset_0_3px_0_var(--tb-shadow)] before:block'
        : 'bg-tb-control shadow-[0_3px_0_var(--tb-shadow)] before:hidden hover:bg-tb-hover hover:before:block data-[preview=hover]:bg-tb-hover data-[preview=hover]:before:block active:bg-tb-hover active:shadow-[inset_0_3px_0_var(--tb-shadow)] active:before:block'"
      :aria-label="t('patchworkshop.library.addAriaLabel', { name: asset.name })"
    >
      <img
        :src="asset.imageUrl"
        alt=""
        draggable="false"
        class="size-full object-contain [image-rendering:pixelated]"
      >
    </button>
  </UTooltip>
</template>
