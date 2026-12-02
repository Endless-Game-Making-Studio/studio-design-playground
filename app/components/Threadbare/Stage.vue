<script setup lang="ts">
/**
 * The work area: the knit ground, with the board on it. The patch stitch goes
 * on the board itself (the `patch-stitch` class), so it follows the board at
 * any zoom; the stage only draws the ground and fills the space it is given.
 */
withDefaults(defineProps<{
  as?: string
}>(), {
  as: 'div'
})
</script>

<template>
  <component :is="as" class="knit flex min-h-0 min-w-0 flex-1 flex-col">
    <slot />
  </component>
</template>
