import { disabled, focusRing } from './shared'

// An 8 px track with the tool colour as its fill, and a white thumb with the
// ink outline and a short hard shadow. Pressed, the thumb takes the stage grey.
export default {
  slots: {
    root: disabled,
    track: 'tb:bg-tb-track tb:rounded-[4px]',
    range: 'tb:bg-tb-tool tb:rounded-[4px]',
    thumb: [
      'tb:size-4 tb:bg-tb-panel tb:ring-0 tb:border-2 tb:[--tw-border-style:var(--tb-outline-style)] tb:border-tb-ink tb:shadow-[0_2px_0_var(--tb-shadow)]',
      'tb:transition-colors tb:hover:bg-tb-hover tb:active:bg-tb-stage',
      focusRing
    ].join(' ')
  },
  compoundVariants: [
    { orientation: 'horizontal', class: { track: 'tb:h-2' } }
  ]
}
