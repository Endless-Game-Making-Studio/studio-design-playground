import button from './button'
import fieldGroup from './field-group'
import { input, inputNumber, select, selectMenu } from './input'
import { dropdownMenu, popover, tooltip } from './menu'
import { modal } from './modal'
import slider from './slider'
import switchUi from './switch'

// The Threadbare look for Nuxt UI components, spread into app.config's `ui`.
// Scoped by the `tb:` variant rather than by where it is registered: see
// shared.ts.
export const threadbareUi = {
  button,
  fieldGroup,
  input,
  inputNumber,
  select,
  selectMenu,
  dropdownMenu,
  popover,
  tooltip,
  slider,
  switch: switchUi,
  modal
}
