---
version: alpha
name: Threadbare Tools
description: >-
  The look of the Threadbare make tools (Pixel Stitch, PatchWorkShop) inside
  Endless Studios: sewn controls, a knit stage and a single tool colour. Values
  come from `app/assets/css/threadbare.css` and the Nuxt UI overrides in
  `app/theme/threadbare/`. They apply only inside a `ThreadbareScope` root; the
  rest of the platform follows the root `DESIGN.md`.
colors:
  primary: "#217d94"
  primary-hover: "#20758c"
  primary-pressed: "#1f6d84"
  on-primary: "#ffffff"
  ink: "#161c2e"
  muted: "#364356"
  dimmed: "#62748e"
  panel: "#ffffff"
  control: "#f8fafc"
  stage: "#f1f5f9"
  track: "#e2e8f0"
  divider: "#cad5e2"
  hover: "#e3eef2"
  selected: "#cde1e7"
  danger: "#de1b41"
  shadow: "rgb(22 28 46 / 0.14)"
  stitch-dark: "rgb(22 28 46 / 0.35)"
  patch: "rgb(22 28 46 / 0.45)"
  knit: "rgb(22 28 46 / 0.03)"
  backdrop: "rgb(22 28 46 / 0.45)"
typography:
  window-title:
    fontFamily: Jersey 25
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1
  panel-title:
    fontFamily: Jersey 25
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: 0.44px
  row-label:
    fontFamily: Jersey 25
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1
  control-label:
    fontFamily: Jersey 25
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1
  control-label-sm:
    fontFamily: Jersey 25
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1
  menu-item:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 500
  field-value:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: 500
  body:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  meta:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: 400
rounded:
  swatch: 3px
  inner: 4px
  piece: 6px
spacing:
  stitch-inset: 4px
  group-inset: 2px
  panel-padding: 12px
  window-padding: 24px
  header-height: 74px
  row-min-height: 44px
components:
  button-neutral:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    typography: "{typography.control-label}"
    rounded: "{rounded.piece}"
    height: 34px
  button-neutral-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.control-label}"
    rounded: "{rounded.piece}"
    height: 34px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-primary-pressed:
    backgroundColor: "{colors.primary-pressed}"
    textColor: "{colors.on-primary}"
  button-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
    rounded: "{rounded.piece}"
  field:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    typography: "{typography.field-value}"
    rounded: "{rounded.piece}"
    height: 34px
  list-row:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    typography: "{typography.row-label}"
    rounded: "{rounded.piece}"
    padding: 12px
    height: 44px
  list-row-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    padding: "{spacing.panel-padding}"
  floating:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.menu-item}"
    rounded: "{rounded.piece}"
  tooltip:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inner}"
  hold-hint:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.panel}"
    rounded: "{rounded.inner}"
  window:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.window-title}"
    rounded: "{rounded.piece}"
    padding: "{spacing.window-padding}"
  header:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.panel}"
    height: "{spacing.header-height}"
  tab-active:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
  tab:
    backgroundColor: "{colors.stage}"
    textColor: "{colors.ink}"
  slider-track:
    backgroundColor: "{colors.track}"
    rounded: "{rounded.inner}"
    height: 8px
  slider-range:
    backgroundColor: "{colors.primary}"
  switch-off:
    backgroundColor: "{colors.control}"
    width: 36px
    height: 20px
  switch-on:
    backgroundColor: "{colors.primary}"
  hold-fill:
    backgroundColor: "{colors.danger}"
  muted-text:
    textColor: "{colors.muted}"
    backgroundColor: "{colors.panel}"
  dimmed-text:
    textColor: "{colors.dimmed}"
    backgroundColor: "{colors.panel}"
  card:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    rounded: "{rounded.piece}"
  divider-rule:
    backgroundColor: "{colors.divider}"
---

<!-- Scope: the inside of a Threadbare tool (`/make/pixel-stitch`,
     `/make/patchworkshop`). The platform around it (sidebar, top bar, Studio
     Home, Melody Loom's own screen) follows the root DESIGN.md. -->

## Overview

The tools look like fabric. Every control is a sewn piece: a 2 px ink outline, a 6 px corner, a hard shadow 3 px straight down and a dashed stitch running 4 px inside the edge. The work area is a knit ground with the board patched onto it. The mood is warm and handmade, but the layout stays a plain, dense editor: panels at the sides, the board in the middle, tabs across a dark header.

The look is scoped. `ThreadbareScope` (`app/components/Threadbare/Scope.vue`) renders the `.threadbare light` root, holds the `--tb-*` tokens, pins Nuxt UI's `--ui-*` colours to light, and is the portal target, so menus, tooltips and windows opened inside a tool carry the same look. Outside that root nothing changes.

Nuxt UI keeps doing the work. The look is added to its components through classes behind the `tb:` variant (`&:is(.threadbare *)`), in `app/theme/threadbare/*.ts`. Pieces Nuxt UI doesn't have (swatches, frame tiles, size cards, list rows, the header, tabs, the stage) live in `app/components/Threadbare/` with stories under "Threadbare Tools".

Design source: Figma file "Tailor Tools" (`O5bdlNrTxqFmeacMohJmei`), page 📦 Components, section "Threadbare Tools · Components".

## Colors

One tool colour drives everything that says "this tool". It is a single custom property, `--tb-tool`, and every derived colour mixes from it, so changing a tool's colour is one value on the root.

- **Tool / primary (#217d94):** primary buttons, the slider fill, the switch when on, the focus ring, the stitch of a selected control. All tools use this teal for now; per-tool colours (purple for Melody Loom, green for PatchWorkShop) exist in Figma but are not applied.
- **Tool hover (#20758c) and pressed (#1f6d84):** the tool colour darkened with 8% and 16% ink. Darker, not lighter, so white text stays at 4.5:1 or better.
- **Selected (#cde1e7):** the tool colour at 20% over the control colour, for the current tool, a chosen option or the selected layer.
- **Hover wash (#e3eef2):** the tool colour at 10% over the control colour, on any control under the pointer.
- **Ink (#161c2e):** text, outlines, the header background, the hold hint bubble. The shadow, stitch, patch, knit and backdrop colours are this ink at 14%, 35%, 45%, 3% and 45%.
- **Muted (#364356):** secondary text: hints, sizes, counts, descriptions.
- **Dimmed (#62748e):** the faintest text Nuxt UI asks for; avoid it for anything a child has to read.
- **Panel (#ffffff):** panels, windows, menus, tooltips, the active tab, and the ground under the knit.
- **Control (#f8fafc):** the fill of buttons, fields and rows.
- **Stage (#f1f5f9):** inactive tabs and Nuxt UI's elevated background.
- **Track (#e2e8f0) and divider (#cad5e2):** slider tracks, 2 px panel and window rules, and the lighter stitch on rows and grouped buttons.
- **Danger (#de1b41):** only the fill of a destructive hold (Hold to delete). The platform's red-500, so a hold looks the same inside a tool and out.

The tool is always light. Platform dark mode never reaches inside it.

## Typography

Two faces, with a clear split:

- **Jersey 25** (pixel display face) for titles and labels of controls: window titles 24, panel titles 22, row and card labels 20, button labels 18 (16 at the smallest size, 20 at the two largest), switch labels 18. Always weight 400, line height 1.
- **Inter** for content and for every number readout: field values 13 medium, menu items 14 medium, body 14, hints and counts 13 or 12 in the muted colour. Zoom, size, FPS, opacity and counts are Inter with tabular numbers, never Jersey.

Jersey comes from Google Fonts on the web and is bundled by `@nuxt/fonts` for the offline desktop build.

Arabic only changes the faces: Changa takes the place of Jersey and Noto Sans Arabic the place of Inter, for Arabic letters only. Digits, colour codes and Latin names keep the English faces. The layout never mirrors: text runs right to left inside its box (`unicode-bidi: plaintext`), and everything stays where it is in English.

## Layout

A full-screen editor with no Studio sidebar:

- **Header:** a 74 px strip of the dark "Void" art (ink background) across the top. Project tabs sit on the left and reach 2 px past the bottom edge so the active one joins the panel below. The Threadbare logo with the tool's name sits on the right.
- **Panels:** white panels around the stage, each with a 2 px divider on the side facing the stage. Pixel Stitch has a 63 px action bar on top, the tool bar on the left, a 328 px colour and layers panel on the right and the animation strip below. PatchWorkShop has the 264 px asset library on the left and the 328 px layers panel on the right.
- **Stage:** fills the rest. The board sits centred on the knit ground.
- **Below 1024 px** (`lg`), PatchWorkShop's side panels leave the screen: a 56 px bar takes their buttons and each panel opens as a bottom drawer. Pixel Stitch has no narrow layout yet; it is designed for 1024 px and up.

Spacing follows Tailwind's 4 px scale. The recurring values: 4 px stitch inset, 2 px between the parts of a button group, 12 px inside panels and rows, 24 px inside windows, 44 px minimum row height.

## Elevation & Depth

Depth is a hard shadow with no blur, always straight down in ink at 14%:

- **3 px** on controls, rows, cards, menus and tooltips.
- **2 px** on a slider thumb.
- **6 px** on windows, over an ink backdrop at 45%.

Pressing a button sinks it the 3 px of its shadow and moves the shadow inside (`inset 0 3px 0`), so it reads as pushed in. Nothing in a tool uses soft shadows, gradients or blur.

## Shapes

- **Sewn piece:** a 2 px ink outline with a 6 px radius. Controls (buttons, fields, rows, swatches, switches, slider thumbs) draw the outline dotted, the nearest CSS gets to Figma's tight dash. Panels, cards, windows, menus and frame tiles keep it solid. The style is one property, `--tb-outline-style`.
- **Stitch:** a 1.5 px dashed line (4 on, 3 off) 4 px inside a control's edge, drawn with the `stitch` utility. Darker on neutral controls, lighter on rows and grouped buttons, in the tool colour when selected, translucent white on primary buttons.
- **Knit:** rows of V stitches, 25 × 12.5 px, in ink at 3% over white (`knit` utility), behind the board.
- **Patch stitch:** the board gets an ink edge and a dashed outline 6 px out from it (`patch-stitch` utility), drawn outside the box so the board keeps its size at any zoom.
- **Radii:** 6 px for pieces, 4 px for inner parts (bare buttons, tooltips, menu rows, slider tracks), 3 px for colour swatches.

## Components

- **Buttons** are `UButton`. Neutral (control fill, ink text) is the default; primary (tool fill, white text) is the one main action of a screen or window; `primary` with `outline`/`soft`/`subtle` is the selected state. Sizes run 26 / 30 / 34 / 38 / 42 px; icon-only buttons are square at that height. `ghost` and `link` buttons are bare: no outline, shadow or stitch, only the hover wash (a tab's close, a row's actions).
- **Button groups** are `UFieldGroup`: one sewn piece around the group, parts 2 px inside, separated by a short ink rule (Undo and Redo, steppers).
- **Fields** (`UInput`, `UInputNumber`, `USelect`, `USelectMenu`) are sewn pieces in the control colour with Inter values.
- **Menus, popovers and select lists** are floating pieces: white, solid ink edge, 3 px shadow, rows with the hover wash.
- **Tooltips** keep Nuxt UI's size and placement and take the ink edge and hard shadow.
- **Windows** (`UModal`): white, a Jersey 24 title with the close button in the header row, 2 px divider rules between header, body and footer.
- **Sliders:** an 8 px track filled with the tool colour; a white 16 px thumb with the dotted ink outline.
- **Switches:** a 36 × 20 sewn track, control colour when off and tool colour when on, with a white thumb.
- **List rows** (`ThreadbareListRow`): a layer or a project. A sewn row with the lighter stitch; selected, the tint and the stitch in the tool colour. Jersey 20 label, muted Inter meta beside it.
- **Hold to confirm** (`HoldToConfirm.vue`): destructive actions (delete a layer, a frame, a project) need a one-second hold, shown as a ring filling in danger red. A quick click that confirms nothing teaches the hold: the button nudges sideways, the ring flashes to about 20% and drains, and a dark "Hold to delete" bubble shows for about 1.8 s. With reduced motion only the bubble appears.
- **Notice bar:** one line under the board that grows when the text wraps, rather than covering the board.

Motion follows `docs/animation.md`: transforms and opacity only, ease-out curves, and nothing moves under `prefers-reduced-motion`. Entering a part of the PatchWorkShop library slides (about 250 ms, ease-out-quint); search results swap without sliding.

## Do's and Don'ts

### Do

- Wrap a tool in `ThreadbareScope` and let Nuxt UI components pick up the look from `app/theme/threadbare/`.
- Use the tokens (`bg-tb-control`, `text-tb-muted`, `border-tb-ink`, `bg-tb-tool`) and the `sewn`, `stitch`, `knit` and `patch-stitch` utilities instead of raw values.
- Prefix an instance override with `tb:` so it beats the themed class.
- Keep a stitched `UButton` positioned (`tb:relative`, never `tb:static`): the stitch is drawn against the nearest positioned ancestor.
- Hide a control that does nothing in the current state instead of showing it disabled.
- Use Inter for numbers and content, Jersey for titles and labels.
- Draw art (previews, empty states, sample sprites) to the Threadbare Visual Style Guide: 2 px outline in `#161c2e`, three-tone cel shading lit from above, a translucent ground shadow, no gradients or dithering.
- Check a change from outside the tool too: `/`, `/make/melody-loom` and the other platform pages must look exactly the same.

### Don't

- Don't apply per-tool colours yet, and don't set `--tb-tool` anywhere but the tool's root.
- Don't add `dark:` variants inside a tool or let platform dark mode in.
- Don't mirror the layout for right-to-left languages.
- Don't use soft shadows, gradients or blurred elevation.
- Don't use red for anything but the destructive hold.
- Don't show an always-visible "Hold to delete" label or replace the hold with instant delete and Undo; both were tried and rejected.
- Don't use characters or game art as size or detail hints in the UI; use abstract icons.
- Don't reach for platform tokens (`--ui-*` from the root `DESIGN.md`, orange `primary`) from inside a tool: inside the root, `--ui-primary` is the tool colour.
