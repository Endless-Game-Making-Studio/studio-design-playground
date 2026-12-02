<script setup lang="ts">
/**
 * A white surface around the stage (the tool bar on the left, the colour and
 * layers on the right, the animation drawer below). Its 2 px divider sits on
 * the side that faces the stage. The content is the caller's.
 */
withDefaults(defineProps<{
  /** The side the divider is drawn on, the one facing the stage. */
  edge?: 'top' | 'right' | 'bottom' | 'left' | 'none'
  as?: string
}>(), {
  edge: 'none',
  as: 'div'
})

const edgeClass = {
  top: 'border-t-2',
  right: 'border-r-2',
  bottom: 'border-b-2',
  left: 'border-l-2',
  none: ''
} as const
</script>

<template>
  <component :is="as" class="border-tb-divider bg-tb-panel text-tb-ink" :class="edgeClass[edge]">
    <slot />
  </component>
</template>
