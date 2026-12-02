// A window over the tool (Figma 404:7677): a white panel with the ink edge and
// a deeper hard shadow, a Jersey title, and 2 px rules between the title, the
// fields and the actions. The backdrop is the ink at 45%.
export const modal = {
  slots: {
    overlay: 'tb:bg-[rgb(22_28_46/0.45)]',
    content: 'tb:rounded-[6px] tb:border-2 tb:border-tb-ink tb:bg-tb-panel tb:text-tb-ink tb:shadow-[0_6px_0_var(--tb-shadow)] tb:ring-0 tb:divide-y-2 tb:divide-tb-divider',
    header: 'tb:gap-3 tb:px-6 tb:py-4',
    wrapper: 'tb:min-w-0 tb:flex-1',
    title: 'tb:font-jersey tb:text-[24px] tb:leading-none tb:font-normal tb:text-tb-ink',
    description: 'tb:text-tb-muted',
    body: 'tb:p-6',
    footer: 'tb:gap-3 tb:px-6 tb:py-4',
    // In the header's row beside the title, as Figma draws it, rather than
    // pinned to the corner. Relative, not static: the button's stitch is
    // positioned against it.
    close: 'tb:relative tb:inset-auto tb:shrink-0'
  }
}
