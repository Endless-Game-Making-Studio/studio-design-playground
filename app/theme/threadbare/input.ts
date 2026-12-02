import { disabled, floating, floatingItem, focusRing, sewn } from './shared'

// A sewn field. Values are Inter (they are content, not labels), in ink on the
// control colour.
const field = [
  sewn,
  'tb:bg-tb-control tb:text-tb-ink tb:text-[13px] tb:font-medium tb:placeholder:text-tb-muted/70 tb:focus-visible:ring-0',
  focusRing,
  disabled
].join(' ')

const fieldSizes = {
  xs: { base: 'tb:h-[26px]' },
  sm: { base: 'tb:h-[30px]' },
  md: { base: 'tb:h-[34px]' },
  lg: { base: 'tb:h-[38px]' },
  xl: { base: 'tb:h-[38px]' }
}

// Fields drawn without a frame stay without one.
const unframed = { variant: ['ghost', 'none'], class: { base: 'tb:border-0 tb:shadow-none tb:bg-transparent' } }

export const input = {
  slots: { base: field },
  variants: { size: fieldSizes },
  compoundVariants: [unframed]
}

export const inputNumber = {
  slots: { base: field },
  variants: { size: fieldSizes },
  compoundVariants: [unframed]
}

export const select = {
  slots: {
    base: field,
    content: floating,
    item: floatingItem
  },
  variants: { size: fieldSizes },
  compoundVariants: [unframed]
}

export const selectMenu = {
  slots: {
    base: field,
    content: floating,
    item: floatingItem
  },
  variants: { size: fieldSizes },
  compoundVariants: [unframed]
}
