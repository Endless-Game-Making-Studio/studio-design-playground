// Figma 404:7677 draws the counts as the zoom stepper's group: −, the value
// and + as parts with the light stitch, ink rules between them, ink icons. The
// input itself is the sewn outline; an input can't take a pseudo-element, so
// the value's stitch is drawn by the root, 33 px in from each side (2 px edge,
// 2 px padding, the 24 px button and the 5 px gap with its rule).
// Shared by every count field (a sprite sheet's columns and rows) so the
// import and export windows draw them the same.
export const countStepperUi = {
  root: 'tb:stitch tb:[--tb-stitch-color:var(--tb-stitch-light)] tb:before:inset-y-[4px] tb:before:inset-x-[33px] tb:before:z-[1]',
  base: 'tb:px-[33px] tb:tabular-nums',
  decrement: 'tb:ps-[4px] tb:after:absolute tb:after:top-1/2 tb:after:left-[30px] tb:after:h-[15px] tb:after:w-px tb:after:-translate-y-1/2 tb:after:bg-tb-ink',
  increment: 'tb:pe-[4px] tb:before:absolute tb:before:top-1/2 tb:before:-left-[3px] tb:before:h-[15px] tb:before:w-px tb:before:-translate-y-1/2 tb:before:bg-tb-ink'
}

export const countStepperButton = {
  color: 'neutral' as const,
  variant: 'ghost' as const,
  class: 'tb:h-[26px] tb:w-6 tb:justify-center tb:rounded-[2px] tb:px-0 tb:before:block tb:before:inset-0 tb:[--tb-stitch-color:var(--tb-stitch-light)]'
}
