<script setup lang="ts">
/**
 * One choice shown as a card: a picture, a size in Jersey, a hint under it.
 * Pixel Stitch's start screen draws its four board sizes with it. The card
 * only draws; choosing (a radio group around it) is the caller's.
 */
withDefaults(defineProps<{
  label: string
  hint?: string
  /** A small tag in the top corner, e.g. "Default". */
  badge?: string
  selected?: boolean
  as?: string
}>(), {
  hint: undefined,
  badge: undefined,
  selected: false,
  as: 'span'
})

defineSlots<{
  /** The picture in the white thumbnail. */
  preview?: () => unknown
}>()
</script>

<template>
  <!-- Panels and cards keep a solid ink edge in Figma; only controls take the
       dotted outline. The stitch is the lighter one, or the tool colour when
       chosen. -->
  <component
    :is="as"
    class="stitch relative flex h-[170px] w-full flex-col items-center justify-center gap-1.5 rounded-[6px] border-2 border-solid border-tb-ink px-2 text-center text-tb-ink shadow-[0_3px_0_var(--tb-shadow)] transition-colors"
    :class="selected
      ? 'bg-tb-selected [--tb-stitch-color:var(--tb-selected-stitch)]'
      : 'bg-tb-control [--tb-stitch-color:var(--tb-stitch-light)] hover:bg-tb-hover'"
  >
    <span class="mb-1 grid size-16 shrink-0 place-items-center overflow-hidden rounded-[4px] border border-tb-divider bg-tb-panel">
      <slot name="preview" />
    </span>
    <span class="font-jersey text-[24px] leading-none font-normal tabular-nums">{{ label }}</span>
    <span v-if="hint" class="text-xs text-tb-muted">{{ hint }}</span>
    <span
      v-if="badge"
      class="absolute top-2 right-2 rounded-[4px] bg-tb-track px-1.5 py-0.5 text-[10px] leading-none font-semibold text-tb-ink"
    >
      {{ badge }}
    </span>
  </component>
</template>
