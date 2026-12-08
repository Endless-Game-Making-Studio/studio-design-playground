<script setup lang="ts">
/**
 * A labelled group of asset tiles: one style inside a part, or one part's
 * results while searching (then with its count on the right). The tiles go
 * in the default slot and fill a three-column grid.
 */
withDefaults(defineProps<{
  label: string
  count?: number
}>(), {
  count: undefined
})

defineSlots<{
  default?: () => unknown
}>()

const headingId = useId()
</script>

<template>
  <section class="flex flex-col gap-2.5" :aria-labelledby="headingId">
    <div class="flex items-baseline justify-between gap-2 text-[11px] font-medium text-tb-muted">
      <h3 :id="headingId">
        {{ label }}
      </h3>
      <span v-if="count !== undefined" class="tabular-nums">{{ count }}</span>
    </div>
    <div class="grid grid-cols-3 gap-2">
      <slot />
    </div>
  </section>
</template>
