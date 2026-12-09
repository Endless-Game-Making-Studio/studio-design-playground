<script setup lang="ts">
import { AnimatePresence, Motion } from 'motion-v'
import type { Notice } from '~/composables/usePatchWorkShop'

/**
 * PatchWorkShop's notice line, with Pixel Stitch's look: one discreet line,
 * right-aligned, that replaces itself. It takes the notice as a prop because
 * the start screen, which has no editor, shows one too.
 */
defineProps<{
  notice: Notice | null
}>()

const INK = {
  success: 'text-tb-muted',
  info: 'text-tb-muted',
  error: 'text-error'
} as const

const ICON = {
  success: 'lucide:check',
  info: 'lucide:info',
  error: 'lucide:triangle-alert'
} as const
</script>

<template>
  <!-- The strip keeps its height whether or not there is anything to say, so
       the board above it does not shift each time a notice comes and goes. -->
  <div class="flex h-7 shrink-0 items-center justify-end px-4" aria-live="polite" aria-atomic="true">
    <AnimatePresence>
      <Motion
        v-if="notice"
        :key="notice.id"
        :initial="{ opacity: 0, y: 4 }"
        :animate="{ opacity: 1, y: 0 }"
        :exit="{ opacity: 0, y: -4 }"
        :transition="{ duration: 0.18 }"
        class="flex items-center gap-1.5 text-[13px]"
        :class="INK[notice.color]"
        data-testid="notice"
      >
        <Icon :name="ICON[notice.color]" class="size-3.5" />
        <span>{{ notice.text }}</span>
      </Motion>
    </AnimatePresence>
  </div>
</template>
