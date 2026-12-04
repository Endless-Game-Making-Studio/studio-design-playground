<script setup lang="ts">
/**
 * A grid that gets finer with the board size, so the start screen shows how
 * much detail each size allows without asking anyone to picture "64×64". An
 * icon rather than a drawing: a character here read as something to copy.
 */
const props = defineProps<{ size: number }>()

// Real cell counts (16 to 128) would blur into a flat patch at this size; one
// line per 8 pixels keeps every step readable.
const cells = computed(() => Math.max(2, props.size / 8))
const lines = computed(() => Array.from({ length: cells.value - 1 }, (_, index) => 4 + ((index + 1) * 64) / cells.value))
</script>

<template>
  <svg viewBox="0 0 72 72" fill="none" stroke="currentColor" aria-hidden="true">
    <rect x="4" y="4" width="64" height="64" rx="4" stroke-width="3" />
    <g stroke-width="1.5" opacity="0.55">
      <template v-for="position in lines" :key="position">
        <line :x1="position" y1="4" :x2="position" y2="68" />
        <line x1="4" :y1="position" x2="68" :y2="position" />
      </template>
    </g>
  </svg>
</template>
