import { sewn } from './shared'

// The sewn piece around a group of buttons (Undo and Redo, a stepper): one
// outline and shadow for the whole group, its parts sitting 2 px inside.
export default {
  base: `${sewn} tb:items-center tb:bg-tb-control tb:p-[2px]`,
  variants: {
    orientation: {
      horizontal: 'tb:space-x-0',
      vertical: 'tb:space-y-0'
    }
  }
}
