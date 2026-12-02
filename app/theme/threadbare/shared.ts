// Class strings shared by several Nuxt UI components in the Threadbare look.
// Every class carries the `tb:` variant (app/assets/css/threadbare.css), so it
// only takes effect inside a Threadbare tool's root and the platform keeps its
// own look everywhere else.

// The sewn piece: ink outline, 6 px radius, hard shadow below. `border-2` reads
// its style from --tw-border-style, which takes the tool's outline style.
export const sewn = 'tb:relative tb:rounded-[6px] tb:border-2 tb:[--tw-border-style:var(--tb-outline-style)] tb:border-tb-ink tb:shadow-[0_3px_0_var(--tb-shadow)] tb:ring-0'

// A 2 px ring in the tool colour, 2 px away from the control.
export const focusRing = 'tb:outline-tb-focus tb:focus-visible:outline-2 tb:focus-visible:outline-offset-2 tb:focus-visible:outline-solid'

export const disabled = 'tb:disabled:opacity-45 tb:aria-disabled:opacity-45'

// A floating surface: menus, popovers, the content of a select.
export const floating = 'tb:rounded-[6px] tb:border-2 tb:border-tb-ink tb:bg-tb-panel tb:text-tb-ink tb:shadow-[0_3px_0_var(--tb-shadow)] tb:ring-0'

// A row of a floating list: the hover wash of the tool colour, Inter labels.
export const floatingItem = 'tb:text-[14px] tb:font-medium tb:text-tb-ink tb:before:rounded-[4px] tb:data-highlighted:before:bg-tb-hover tb:data-highlighted:text-tb-ink'
