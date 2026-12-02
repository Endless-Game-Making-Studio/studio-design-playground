import { disabled, focusRing, sewn } from './shared'

const otherColors = ['secondary', 'success', 'info', 'warning', 'error', 'kids', 'purple', 'blue', 'rose']

// A bare button: no outline, shadow or stitch, only the hover wash. Ghost and
// link buttons (a tab's close, a row's actions) are drawn this way.
const bare = 'tb:border-0 tb:shadow-none tb:before:hidden tb:rounded-[4px] tb:bg-transparent tb:active:translate-y-0 tb:active:shadow-none tb:hover:bg-tb-hover tb:active:bg-tb-hover tb:disabled:bg-transparent tb:aria-disabled:bg-transparent'

export default {
  slots: {
    base: [
      sewn,
      'tb:stitch tb:font-jersey tb:font-normal tb:leading-none',
      // Pressed: the button sinks the 3 px of its shadow and the shadow moves
      // inside, so it reads as pushed in rather than just darker.
      'tb:transition-[background-color,translate,box-shadow] tb:active:translate-y-[3px] tb:active:shadow-[inset_0_3px_0_var(--tb-shadow)]',
      focusRing,
      disabled
    ].join(' '),
    leadingIcon: 'tb:size-3.5',
    trailingIcon: 'tb:size-3.5'
  },
  variants: {
    size: {
      xs: { base: 'tb:h-[26px] tb:gap-1 tb:px-2 tb:text-[16px]' },
      sm: { base: 'tb:h-[30px] tb:gap-1.5 tb:px-3 tb:text-[18px]' },
      md: { base: 'tb:h-[34px] tb:gap-1.5 tb:px-3 tb:text-[18px]' },
      lg: { base: 'tb:h-[38px] tb:gap-2 tb:px-3.5 tb:text-[20px]', leadingIcon: 'tb:size-4', trailingIcon: 'tb:size-4' },
      xl: { base: 'tb:h-[42px] tb:gap-2 tb:px-4 tb:text-[20px]', leadingIcon: 'tb:size-4', trailingIcon: 'tb:size-4' }
    }
  },
  compoundVariants: [
    // Neutral: the control colour, ink text, the darker stitch.
    {
      color: 'neutral',
      variant: ['solid', 'outline', 'soft', 'subtle'],
      class: 'tb:bg-tb-control tb:text-tb-ink tb:[--tb-stitch-color:var(--tb-stitch-dark)] tb:hover:bg-tb-hover tb:active:bg-tb-hover tb:disabled:bg-tb-control tb:aria-disabled:bg-tb-control'
    },
    // Primary is the tool colour; the hover lifts it with white, the press
    // darkens it with ink.
    {
      color: 'primary',
      variant: 'solid',
      class: 'tb:bg-tb-tool tb:text-tb-on-tool tb:[--tb-stitch-color:var(--tb-on-tool-stitch)] tb:hover:bg-[color-mix(in_srgb,white_14%,var(--tb-tool))] tb:active:bg-[color-mix(in_srgb,var(--tb-ink)_16%,var(--tb-tool))] tb:disabled:bg-tb-tool tb:aria-disabled:bg-tb-tool'
    },
    // The selected state of a control (the current tool, a chosen option): the
    // tool colour as a tint, and the stitch in the tool colour.
    {
      color: 'primary',
      variant: ['outline', 'soft', 'subtle'],
      class: 'tb:bg-tb-selected tb:text-tb-ink tb:[--tb-stitch-color:var(--tb-selected-stitch)] tb:hover:bg-tb-selected tb:active:bg-tb-selected tb:disabled:bg-tb-selected tb:aria-disabled:bg-tb-selected'
    },
    {
      color: otherColors,
      variant: 'solid',
      class: 'tb:[--tb-stitch-color:var(--tb-on-tool-stitch)]'
    },
    { variant: ['ghost', 'link'], class: bare },
    { color: 'neutral', variant: ['ghost', 'link'], class: 'tb:text-tb-ink' },
    { color: 'primary', variant: ['ghost', 'link'], class: 'tb:text-tb-tool' },
    // Icon-only buttons are square at their size's height.
    { square: true, size: 'xs', class: 'tb:w-[26px] tb:justify-center tb:px-0' },
    { square: true, size: 'sm', class: 'tb:w-[30px] tb:justify-center tb:px-0' },
    { square: true, size: 'md', class: 'tb:w-[34px] tb:justify-center tb:px-0' },
    { square: true, size: 'lg', class: 'tb:w-[38px] tb:justify-center tb:px-0' },
    { square: true, size: 'xl', class: 'tb:w-[42px] tb:justify-center tb:px-0' },
    // One part of a UFieldGroup, which draws the sewn piece around all of them:
    // the part keeps only the lighter stitch at its edge, and a short ink rule
    // separates it from the part before. Last, so it wins over the colour and
    // variant classes above.
    {
      fieldGroup: ['horizontal', 'vertical'],
      class: [
        'tb:h-[26px] tb:border-0 tb:shadow-none tb:rounded-[2px] tb:bg-transparent tb:before:block tb:before:inset-0 tb:[--tb-stitch-color:var(--tb-stitch-light)]',
        'tb:active:translate-y-0 tb:active:shadow-none tb:hover:bg-tb-hover tb:active:bg-tb-hover tb:disabled:bg-transparent tb:aria-disabled:bg-transparent',
        'tb:not-first:ml-[5px] tb:not-first:after:absolute tb:not-first:after:top-1/2 tb:not-first:after:-left-[3px] tb:not-first:after:h-[15px] tb:not-first:after:w-px tb:not-first:after:-translate-y-1/2 tb:not-first:after:bg-tb-ink'
      ].join(' ')
    }
  ]
}
