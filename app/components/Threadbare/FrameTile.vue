<script setup lang="ts">
/**
 * One frame of an animation in a timeline: a thumbnail, a number and the
 * frame's actions. A solid ink outline and the hard shadow, with no stitch, so
 * a strip of them reads as artwork rather than as a row of buttons. The tile
 * only draws; selecting, dragging and the actions are the caller's, through
 * its slots and attributes.
 *
 * `previous` and `next` are the frames before and after the current one that
 * cast a ghost while onion skinning is on: the outline takes the colour of the
 * ghost each one draws on the board. `add` is the dashed tile at the end of
 * the strip.
 */
withDefaults(defineProps<{
  state?: 'default' | 'selected' | 'previous' | 'next' | 'add'
  /** The frame's number, under the thumbnail. */
  label?: string
  as?: string
}>(), {
  state: 'default',
  label: undefined,
  as: 'div'
})

defineSlots<{
  /** The thumbnail (a canvas), or the plus of the `add` tile. */
  default?: () => unknown
  /** After the number: the frame's actions. */
  actions?: () => unknown
}>()

// Ghosted frames take the onion skin colours, the same two the board's ghosts
// are drawn in.
const OUTLINE = {
  default: 'border-tb-ink bg-tb-control hover:bg-tb-hover',
  selected: 'border-tb-ink bg-tb-selected',
  previous: 'border-cornflower-500 bg-tb-control hover:bg-tb-hover',
  next: 'border-teal-500 bg-tb-control hover:bg-tb-hover'
} as const
</script>

<template>
  <component
    :is="as"
    v-if="state === 'add'"
    class="flex h-[116px] w-[104px] shrink-0 items-center justify-center rounded-[6px] border-[1.5px] border-dashed border-tb-muted text-tb-ink transition-colors hover:bg-tb-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tb-focus"
  >
    <slot />
  </component>
  <component
    :is="as"
    v-else
    class="flex h-[116px] w-[104px] shrink-0 flex-col gap-1 rounded-[6px] border-2 border-solid p-1.5 text-tb-ink shadow-[0_3px_0_var(--tb-shadow)] transition-colors"
    :class="OUTLINE[state]"
  >
    <div class="grid h-[76px] shrink-0 place-items-center overflow-hidden rounded-[4px] border border-tb-divider bg-tb-panel">
      <slot />
    </div>
    <div class="flex h-6 shrink-0 items-center gap-0.5 pl-1 pr-0.5">
      <span
        class="grow text-xs tabular-nums"
        :class="state === 'selected' ? 'font-semibold text-tb-ink' : 'font-medium text-tb-muted'"
      >
        {{ label }}
      </span>
      <slot name="actions" />
    </div>
  </component>
</template>
