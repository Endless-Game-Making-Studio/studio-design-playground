<script setup lang="ts">
/**
 * A palette with every colour and its tones on screen at once: one column per
 * colour, its tones top to bottom, each cell a button that picks that tone.
 * The colour itself (the second cell) is drawn taller, so the column reads as
 * one colour with its light and dark versions around it.
 *
 * To assistive tech and the keyboard it is a grid: rows are tones, columns are
 * colours, and the whole palette is one Tab stop with the arrow keys moving
 * between cells. The rows are `display: contents`, so the cells still lay out
 * as framed columns.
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

const gridRef = ref<HTMLElement | null>(null)

const rows = computed(() => (props.ramps[0] ?? []).map((_, row) => row))

const isSelected = (tone: string) => tone.toUpperCase() === props.selected?.toUpperCase()

const cellLabel = (tone: string, row: number) => {
  const name = props.toneNames?.[row]
  return name ? `${tone}, ${name}` : tone
}

interface Cell { row: number, column: number }

const selectedCell = computed<Cell | null>(() => {
  for (const [column, ramp] of props.ramps.entries()) {
    const row = ramp.findIndex(isSelected)
    if (row !== -1) return { row, column }
  }
  return null
})

// The one cell Tab reaches: the tone in hand, or wherever the arrow keys
// last went.
const active = ref<Cell>(selectedCell.value ?? { row: 0, column: 0 })
watch(selectedCell, (cell) => {
  if (cell) active.value = cell
})

const isActive = (row: number, column: number) => active.value.row === row && active.value.column === column

function move(event: KeyboardEvent, row: number, column: number) {
  // The board takes a held Space for panning on the window; stopping it here
  // lets Space press the cell like any button.
  if (event.code === 'Space') return event.stopPropagation()
  const lastRow = rows.value.length - 1
  const lastColumn = props.ramps.length - 1
  const targets: Record<string, Cell> = {
    ArrowUp: { row: Math.max(0, row - 1), column },
    ArrowDown: { row: Math.min(lastRow, row + 1), column },
    ArrowLeft: { row, column: Math.max(0, column - 1) },
    ArrowRight: { row, column: Math.min(lastColumn, column + 1) },
    Home: event.ctrlKey ? { row: 0, column: 0 } : { row, column: 0 },
    End: event.ctrlKey ? { row: lastRow, column: lastColumn } : { row, column: lastColumn }
  }
  const next = targets[event.key]
  if (!next) return
  event.preventDefault()
  active.value = next
  gridRef.value?.querySelector<HTMLElement>(`[data-row="${next.row}"][data-column="${next.column}"]`)?.focus()
}
</script>

<template>
  <div
    ref="gridRef"
    role="grid"
    :aria-label="label"
    class="grid justify-between gap-x-0.5"
    :style="{ gridTemplateColumns: `repeat(${ramps.length}, 26px)` }"
  >
    <div v-for="row in rows" :key="row" role="row" class="contents">
      <div
        v-for="(ramp, column) in ramps"
        :key="column"
        role="gridcell"
        class="overflow-hidden border-x-[1.5px] border-tb-ink"
        :class="[
          row === 0 && 'rounded-t-[3px] border-t-[1.5px]',
          row === rows.length - 1 && 'rounded-b-[3px] border-b-[1.5px] shadow-[0_3px_0_var(--tb-shadow)]'
        ]"
      >
        <!-- The cells touch, so their rings are drawn inside rather than 2 px
             out like every other control: white at the edge, then the ring,
             ink when selected and the tool colour when focused, as on the
             squares. -->
        <button
          type="button"
          class="block w-full cursor-pointer outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--tb-panel),inset_0_0_0_4px_var(--tb-focus)]"
          :class="[
            row === 1 ? 'h-5' : 'h-3.5',
            isSelected(ramp[row]!) && 'shadow-[inset_0_0_0_2px_var(--tb-panel),inset_0_0_0_4px_var(--tb-ink)]'
          ]"
          :style="{ backgroundColor: ramp[row] }"
          :tabindex="isActive(row, column) ? 0 : -1"
          :data-row="row"
          :data-column="column"
          :aria-label="cellLabel(ramp[row]!, row)"
          :aria-pressed="isSelected(ramp[row]!)"
          @focus="active = { row, column }"
          @keydown="move($event, row, column)"
          @click="emit('select', ramp[row]!)"
        />
      </div>
    </div>
  </div>
</template>
