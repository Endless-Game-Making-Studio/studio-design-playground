<script setup lang="ts">
/**
 * One 26 px colour square: a kept colour, an empty square waiting for one, or
 * the current colour. A button unless `as` says otherwise; attributes (aria,
 * click and drag handlers) fall through to it.
 */
const props = withDefaults(defineProps<{
  /** The fill, or null for an empty square. */
  color?: string | null
  /** Rings the square: it holds the colour in hand. */
  selected?: boolean
  /** A dragged colour is over the square and lands here if dropped. */
  dropTarget?: boolean
  as?: string
}>(), {
  color: null,
  selected: false,
  dropTarget: false,
  as: 'button'
})

const state = computed(() => {
  if (props.dropTarget) return 'border-2 border-dashed border-tb-selected-stitch bg-tb-selected'
  if (!props.color) return 'border-[1.5px] border-dashed border-tb-muted hover:bg-tb-hover'
  // The ring sits outside the square with a gap of panel white, so it reads
  // against any fill, dark or light. It is ink; the focus ring takes the same
  // place in the tool colour.
  return props.selected
    ? 'border-[1.5px] border-tb-ink shadow-[0_0_0_2px_var(--tb-panel),0_0_0_4px_var(--tb-ink)]'
    : 'border-[1.5px] border-tb-ink shadow-[0_3px_0_var(--tb-shadow)]'
})
</script>

<template>
  <component
    :is="as"
    :type="as === 'button' ? 'button' : undefined"
    class="relative size-[26px] shrink-0 rounded-[3px] outline-tb-focus focus-visible:outline-2 focus-visible:outline-offset-2"
    :class="[state, as === 'button' && 'cursor-pointer']"
    :style="color && !dropTarget ? { backgroundColor: color } : undefined"
  />
</template>
