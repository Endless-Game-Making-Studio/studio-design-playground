import { disabled, focusRing } from './shared'

// A sewn track, 36 x 20: the control colour when off, the tool colour when on.
// The thumb is a white disc with the ink outline, so it reads on both.
export default {
  slots: {
    base: [
      'tb:border-2 tb:[--tw-border-style:var(--tb-outline-style)] tb:border-tb-ink tb:shadow-[0_3px_0_var(--tb-shadow)]',
      'tb:data-[state=unchecked]:bg-tb-control tb:data-[state=checked]:bg-tb-tool',
      focusRing,
      disabled
    ].join(' '),
    thumb: 'tb:bg-tb-panel tb:border-2 tb:border-tb-ink tb:shadow-none',
    label: 'tb:font-jersey tb:font-normal tb:text-[18px] tb:leading-none tb:text-tb-ink'
  }
}
