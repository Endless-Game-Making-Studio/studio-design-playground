<script setup lang="ts">
import { AnimatePresence, Motion } from 'motion-v'
import { usePixelStitchContext } from '~/composables/usePixelStitchContext'

/**
 * The editor's notice line, along the foot of the canvas area. Everything the
 * editor used to toast lands here instead: one discreet line, right-aligned,
 * that replaces itself. The artist caused these events, so they need
 * acknowledging, not announcing over the drawing.
 */
const editor = usePixelStitchContext()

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
  <!-- The strip keeps one line's height whether or not there is anything to
       say, so the artboard above it does not shift each time a short notice
       comes and goes. A notice too long for one line wraps, and the strip
       grows with it rather than spilling over the artboard or off the screen. -->
  <div class="flex min-h-7 shrink-0 items-center justify-end px-4 py-1" aria-live="polite" aria-atomic="true">
    <AnimatePresence>
      <Motion
        v-if="editor.notice.value"
        :key="editor.notice.value.id"
        :initial="{ opacity: 0, y: 4 }"
        :animate="{ opacity: 1, y: 0 }"
        :exit="{ opacity: 0, y: -4 }"
        :transition="{ duration: 0.18 }"
        class="flex items-start gap-1.5 text-[13px] leading-5"
        :class="INK[editor.notice.value.color]"
      >
        <!-- Centred on the first line, and kept whole when the text wraps. -->
        <Icon :name="ICON[editor.notice.value.color]" class="mt-[3px] size-3.5 shrink-0" />
        <span>{{ editor.notice.value.text }}</span>
      </Motion>
    </AnimatePresence>
  </div>
</template>
