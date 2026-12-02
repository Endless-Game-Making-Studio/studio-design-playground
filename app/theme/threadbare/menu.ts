import { floating, floatingItem } from './shared'

export const dropdownMenu = {
  slots: {
    content: floating,
    item: floatingItem,
    itemLeadingIcon: 'tb:text-tb-ink',
    itemDescription: 'tb:text-tb-muted',
    label: 'tb:font-jersey tb:font-normal tb:text-[16px] tb:text-tb-ink',
    separator: 'tb:bg-tb-divider'
  }
}

export const popover = {
  slots: { content: floating }
}

// Tooltips keep their size and place; they take the ink outline, the hard
// shadow and the tool's colours.
export const tooltip = {
  slots: {
    content: 'tb:rounded-[4px] tb:border-2 tb:border-tb-ink tb:bg-tb-panel tb:text-tb-ink tb:font-medium tb:shadow-[0_3px_0_var(--tb-shadow)] tb:ring-0'
  }
}
