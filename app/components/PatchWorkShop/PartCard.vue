<script setup lang="ts">
import type { LibraryPart } from '~/composables/patchWorkShop/library'

/**
 * One part of the asset library on the "Pick a part" level: the part's cover
 * art, its name in Jersey and how many pieces it holds. A sewn card that
 * behaves as a button; opening the part is the caller's (`click`).
 */
defineProps<{
  part: LibraryPart
}>()

const { t } = useI18n()
</script>

<!-- Raw button, not UButton: the Threadbare button theme draws a one-line
     stitched control, and this is a picture card with two lines of text. The
     note sits outside the template so the button stays the root element
     (the library focuses it through its ref). The `data-preview` variants
     repeat the hover and pressed looks so Storybook can pin each one; a story
     can't force `:hover`. -->
<template>
  <button
    type="button"
    class="relative flex h-[124px] w-full cursor-pointer flex-col items-center gap-1 rounded-[6px] border-2 border-tb-ink bg-tb-control py-2.5 text-tb-ink shadow-[0_3px_0_var(--tb-shadow)] transition-[background-color,box-shadow] [--tw-border-style:var(--tb-outline-style)] hover:bg-tb-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tb-focus active:bg-tb-hover active:shadow-[inset_0_3px_0_var(--tb-shadow)] data-[preview=hover]:bg-tb-hover data-[preview=pressed]:bg-tb-hover data-[preview=pressed]:shadow-[inset_0_3px_0_var(--tb-shadow)]"
  >
    <span class="flex min-h-0 w-full flex-1 justify-center">
      <img
        :src="part.cover.imageUrl"
        alt=""
        draggable="false"
        class="aspect-square h-full object-contain [image-rendering:pixelated]"
      >
    </span>
    <span class="flex flex-col items-center gap-0.5">
      <span class="font-jersey text-[20px] leading-none">{{ part.name }}</span>
      <span class="text-xs text-tb-muted tabular-nums">{{ t('patchworkshop.library.pieces', part.count) }}</span>
    </span>
  </button>
</template>
