<script setup lang="ts">
/**
 * The title of a block in a panel ("Colour", "Layers"), with an optional
 * action on the right (the `action` slot, usually a small UButton).
 */
withDefaults(defineProps<{
  title: string
  /** The heading level, so the panel's outline reads right to a screen reader. */
  level?: 2 | 3 | 4
}>(), {
  level: 2
})
</script>

<template>
  <div class="flex min-h-[30px] items-center justify-between gap-2">
    <component :is="`h${level}`" class="font-jersey text-[22px] leading-none tracking-[0.44px] text-tb-ink">
      {{ title }}
    </component>
    <slot name="action" />
  </div>
</template>
