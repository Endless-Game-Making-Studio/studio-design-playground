<script setup lang="ts">
/**
 * A palette with every colour and its tones on screen at once: one column per
 * colour, its tones top to bottom, each cell a button that picks that tone.
 * The colour itself (the second cell) is drawn taller, so the column reads as
 * one colour with its light and dark versions around it.
 *
 * The columns spread across the width rather than sitting a fixed gap apart,
 * so they fit a panel a couple of pixels narrower than drawn instead of
 * wrapping one column onto a second line.
 */
const props = defineProps<{
  /** One column per colour: its tones, light to dark, the colour second. */
  ramps: string[][]
  /** The tone in hand, ringed wherever it appears. */
  selected?: string | null
  /** The palette's name, for screen readers. */
  label: string
  /** Each row's tone name (highlight, colour, shades), read after a cell's code. */
  toneNames?: string[]
}>()

const emit = defineEmits<{ select: [color: string] }>()

const isSelected = (tone: string) => tone.toUpperCase() === props.selected?.toUpperCase()

const cellLabel = (tone: string, row: number) => {
  const name = props.toneNames?.[row]
  return name ? `${tone}, ${name}` : tone
}
</script>

<template>
  <div role="group" :aria-label="label" class="flex justify-between gap-0.5">
    <div
      v-for="(ramp, column) in ramps"
      :key="column"
      class="flex w-[26px] flex-col overflow-hidden rounded-[3px] border-[1.5px] border-tb-ink drop-shadow-[0_3px_0_var(--tb-shadow)]"
    >
      <button
        v-for="(tone, row) in ramp"
        :key="row"
        type="button"
        class="w-full shrink-0 cursor-pointer outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--tb-focus),inset_0_0_0_4px_var(--tb-panel)]"
        :class="[
          row === 1 ? 'h-5' : 'h-3.5',
          isSelected(tone) && 'shadow-[inset_0_0_0_2px_var(--tb-ink),inset_0_0_0_4px_var(--tb-panel)]'
        ]"
        :style="{ backgroundColor: tone }"
        :aria-label="cellLabel(tone, row)"
        :aria-pressed="isSelected(tone)"
        @click="emit('select', tone)"
      />
    </div>
  </div>
</template>
