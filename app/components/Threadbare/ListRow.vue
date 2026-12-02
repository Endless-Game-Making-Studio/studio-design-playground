<script setup lang="ts">
/**
 * One row of a list: a layer, a project on the start screen. A sewn row with
 * the lighter stitch, or, when selected, the tool colour as a tint and the
 * stitch in the tool colour. The row only draws; what it does when pressed,
 * dragged or renamed is the caller's, through its slots and attributes.
 */
withDefaults(defineProps<{
  label?: string
  /** Small Inter text after the label (a size, a date). */
  meta?: string
  selected?: boolean
  as?: string
}>(), {
  label: undefined,
  meta: undefined,
  selected: false,
  as: 'div'
})

defineSlots<{
  /** Before the label: a drag handle, a thumbnail. */
  leading?: () => unknown
  /** Replaces the label, for a rename field. */
  default?: () => unknown
  /** After the label, at the far end: the row's actions. */
  trailing?: () => unknown
}>()
</script>

<template>
  <component
    :is="as"
    class="sewn stitch flex min-h-[44px] w-full items-center gap-2.5 px-3 text-tb-ink transition-colors"
    :class="selected
      ? 'bg-tb-selected [--tb-stitch-color:var(--tb-selected-stitch)]'
      : 'bg-tb-control [--tb-stitch-color:var(--tb-stitch-light)] hover:bg-tb-hover'"
  >
    <slot name="leading" />
    <span class="flex min-w-0 grow items-baseline gap-2">
      <slot>
        <span class="truncate font-jersey text-[20px] leading-none">{{ label }}</span>
        <span v-if="meta" class="shrink-0 text-[13px] text-tb-muted tabular-nums">{{ meta }}</span>
      </slot>
    </span>
    <slot name="trailing" />
  </component>
</template>
