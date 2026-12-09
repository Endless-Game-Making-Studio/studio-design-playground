# Part D: Shell, look and text

Start screen, project tabs, the Threadbare look, icons, fonts, layout, languages and accessibility.

Source: `apps/studio-new` at commit `98877bc` (branch `main`). Citations are `path:line`, relative to that folder. All sizes are CSS pixels at 100% zoom; in Godot multiply them by `EditorInterface.get_editor_scale()`. "Unverified" means I could not confirm it from the code alone (usually a Nuxt UI default that isn't overridden here).

Companion file: `strings.csv` (same folder). It has every one of the 239 keys under `pixelStitch` in en/es/ar, header `keys,en,es,ar`, UTF-8 without BOM, RFC 4180 quoting.

---

## D1. The tool's frame

From top to bottom, the tool is (`app/components/PixelStitch/Tool.vue:14-40`):

1. **Void header**, 74 px tall: the project tabs on the left and the Threadbare logo with "Pixel Stitch" on the right.
2. **One tab panel**: either the start screen (when no project tab is active) or one workspace per open project. All workspaces stay mounted and hidden ones are only made invisible, so each keeps its undo history, zoom and selection when you switch tabs (`Tool.vue:28-37`). In Godot, hide inactive workspace nodes (`visible = false`) instead of freeing them.

Nothing is drawn until storage has been read, so the start screen never flashes before restored tabs appear (`Tool.vue:15-18`).

The whole tool sits in a root that carries the tokens and forces the light theme. Menus, tooltips and modals opened inside the tool render inside that root, so they get the same look (`app/components/Threadbare/Scope.vue:11-15,22-30`). The root has `lang="<locale>"` set on it (`Scope.vue:17-19,23`). On the web, the platform's own top bar sits above the tool. The desktop app shows the tool on its own (`app/desktop/index.vue:4-18`, `app/pages/make/pixel-stitch.vue:8-12`). The page behind it is `#ffffff` (`app/assets/css/threadbare.css:156-162`). Window title on the web: `pixelStitch.title` = "Threadbare Pixel Stitch" (`pixel-stitch.vue:5`).

### Void header (`app/components/Threadbare/VoidHeader.vue`)

- Bar: height 74, `flex-shrink: 0`, background `--tb-ink` (#161c2e) with `void.png` laid over it (`background-size: cover`, centred). Padding left/right 16, gap 4, children centred vertically (`VoidHeader.vue:18-21`).
- Left slot: fills the remaining width at full height, children aligned to the **bottom** (`items-end`), gap 4 (`VoidHeader.vue:22-24`). The tabs go here.
- Right: logo block, 148 × 70, no shrink, content centred vertically (`VoidHeader.vue:28`).
  - Crop box 137 × 46, `overflow: hidden` (`:29`). Inside it, the image `thread-beside-text.png` (704 × 256 source) is drawn at 117.53% × 126.73% of the box (about 161.0 × 58.3 px), offset by left −10.18% (−13.9 px) and top −14.36% (−6.6 px). This crops away the empty margin in the file (`:26-34`). Drop shadow 0 2 px 0 `rgb(0 0 0 / 0.12)`, no blur. Alt text "Threadbare" (role img, which a test checks: `tests/e2e/pixel-stitch-threadbare.spec.ts:30`).
  - Tool name "Pixel Stitch" (not translated; passed as a literal, `Tool.vue:19`): positioned at top 52 / left 92 inside the 148 × 70 block. A longer tool name (PatchWorkShop) instead ends where "Pixel Stitch" ends (1 px past the block's right edge) and grows to the left. Jersey 25, 13 px, line-height 1, white, `nowrap`, text shadow 0 0.5 px 0 black (`VoidHeader.vue:36-45`).
- The doc comment says the active tab "should reach 2 px past the header's bottom edge" (`VoidHeader.vue:8-9`). The tab code doesn't do this: tabs are 42 px tall and bottom-aligned, flush with the header's bottom (`Threadbare/ProjectTabs.vue:116`). **Unverified** which one is intended. Build what ships: flush.

Art licence: `app/assets/threadbare/ATTRIBUTION.md:1-10`. Both files come from Threadbare and are CC-BY-SA-4.0. The logo must never be redrawn, recoloured or retyped. `void.png` (1040 × 672) is exported from Figma node `378:5011`.

---

## D2. Project tabs (`app/components/Threadbare/ProjectTabs.vue`, used through `app/components/PixelStitch/ProjectTabs.vue`)

Built by hand, not with Nuxt UI's tabs, because each tab has its own close button and a button can't be nested inside another button (`ProjectTabs.vue:6-13`). In Godot this maps directly onto an `HBoxContainer` of tab nodes, each a `PanelContainer` holding [tab button][close button]. Don't use `TabBar`, which can't draw the start tab or the size chip.

### Structure

`nav` (label `pixelStitch.projects.tabsLabel` = "Open projects"), full height, children bottom-aligned, gap 4 (`:109`):

1. **Tab list** (`role=tablist`, same label), gap 4, children bottom-aligned. It scrolls **horizontally** when it overflows and never vertically, so tabs keep their width instead of being squashed (`:110-112`; test `tests/e2e/pixel-stitch-projects.spec.ts:90-100`). In Godot: `ScrollContainer` with horizontal scrolling on and vertical scrolling disabled.
2. One **project tab** per open project, in open order (`:113-171`).
3. The **start tab**, last in the list, only while the start screen is showing (`:173-199`).
4. The **"+" button**, outside the scrolling list, only while the start screen is *not* showing (`:202-213`).

### Project tab

| Part | Value | Source |
|---|---|---|
| Box | height 42; width min 120, max 240; no shrink; top corners radius 5, bottom square; colour transition | `:116` |
| Active | background `--tb-panel` #ffffff, text `--tb-ink` | `:117-118` |
| Inactive | background `--tb-tab` #f1f5f9, text `--tb-muted` #364356; hover background `--tb-hover` #e3eef2 | `:119` |
| Tab button | fills the tab; padding left 14, right 4; gap 8; text Jersey 25 **19 px**; left-aligned; inherits the tab's text colour; no fill of its own on hover/press (the wrapper paints the state); focus ring drawn **inside** (offset −4) because the strip clips anything outside | `:138-150` |
| Size chip | the board size number ("32"), Inter 11 px semibold (600), line-height 1, tabular digits; padding 2 × 5; radius 4. Active: background `--tb-selected` #cde1e7, ink text. Inactive: background `--tb-track` #e2e8f0, muted text. Hidden from screen readers | `:151-156`; the number from `PixelStitch/ProjectTabs.vue:11-14` |
| Name | truncated with an ellipsis | `:157` |
| Name tooltip | the full project name, shown **below** the tab | `:134` |
| Close button | ghost "x" (lucide `x`), 20 × 20, no padding, right margin 8, vertically centred, `currentColor`. Tooltip below: "Close tab. The project stays saved." Accessible name "Close {name}" | `:160-170` |

A ghost button (close, "+", row actions) has no border, shadow or stitch. Its radius is 4, its background transparent, and it shows the `--tb-hover` wash on hover and press (`app/theme/threadbare/button.ts:5-7,57-58`).

Accessible name of a tab: `pixelStitch.projects.tabLabel` = "{name}, {size}" where size is "32×32" (multiplication sign U+00D7) (`:31-34`, `:145`; the size from `PixelStitch/ProjectTabs.vue:11-14`). Tests depend on this: `pixel-stitch-projects.spec.ts:86`. The visible text reads "32Alpha" (chip + name), which `pixel-stitch-projects.spec.ts:190` checks.

### Start tab

Height 42, top radius 5, white panel, ink text, always looks active (`:175-178`). Content: `role=tab`, `aria-selected=true`, focusable. Padding left 14, right 4, gap 8, Jersey 19 px. A 14 px lucide `sparkles` icon, then "New project" (`pixelStitch.projects.newTab`) (`:179-187`). If at least one project is open, a 20 × 20 ghost "x" follows with the accessible name "Close the new project tab" (`:188-197`). Otherwise there's an 8 px spacer (`:198`). This tab exists so the strip always shows where you are (`:173-174`).

### "+" button

42 × 42, top radius 5, background `--tb-tab`, lucide `plus`, ghost, focus ring inset by 4. Tooltip below and accessible name both "New project" (`pixelStitch.projects.new`). It opens the start screen (`:204-212`). It's hidden while the start screen shows, because "a control that does nothing in the current state is hidden" (`:202-203`; test `pixel-stitch-projects.spec.ts:69,76`).

### Behaviour

- **Click** a tab: it becomes active (`:147`).
- **Keyboard** (roving focus, `:36-65`): only the active tab is in the Tab order (`tabindex 0`, the others −1, `:144`). Left/Right move with wrap-around, Home goes to the first tab and End to the last, and each move **activates** the tab it lands on and focuses it. F2 starts a rename. Test: `pixel-stitch-projects.spec.ts:194-204`.
- **Rename**: double-click or F2. The tab is activated and its button is swapped for a text field (`:121-133`): size xs (height 26), padding 8, text 14 px, no shadow, margins left 8 / right 4, max 40 characters, accessible name "Project name" (`pixelStitch.projects.rename`). The field gets focus with its text selected (`:79-89`). Enter or blur commits, Esc cancels, and focus goes back to the tab either way (`:91-105`). The name is trimmed and cut to 40 characters, and an empty name keeps the old one (`app/composables/useToolProjects.ts:9-11,152-156`).
- **Close** a tab: the project stays saved and listed on the start screen. If it was the active tab, the tab to its right becomes active, else the one to its left, else the start screen (`useToolProjects.ts:142-150`; test `pixel-stitch-projects.spec.ts:166-174`).
- **"+"**: remembers the current tab, then shows the start screen (`useToolProjects.ts:130-134`). Closing the start tab returns to that remembered tab if it's still open, else to the last open tab (`:136-140`).
- Opening, creating or importing a project appends its tab at the end and activates it (`useToolProjects.ts:86-97,113-122`). Opening a project that's already open only switches to it (`pixel-stitch-projects.spec.ts:176-183`).
- The open tabs, their order and the active one survive a reload (`pixel-stitch-projects.spec.ts:185-193`). Storage itself is covered in another part of this spec.

---

## D3. Start screen (`app/components/PixelStitch/StartScreen.vue`)

### Container

- Background: the **knit** ground (D5.4), which stays still while the column scrolls over it (`StartScreen.vue:103-105`).
- Scroll area: vertical scroll; padding 40 top/bottom; 16 left/right, 24 from 640 px up (`:105`).
- Column: centred, max width 760, vertical stack with **40 px** gaps between its four blocks (`:106`).

Top to bottom: New project card → Your projects → Examples → (desktop only) footer.

### 1. New project card (`:107-181`)

A Threadbare panel (`:77-78`): white `--tb-panel`, **solid** 2 px ink border, radius 6, hard shadow 0 3 0 `--tb-shadow`, and the stitch in `--tb-stitch-light` (#cad5e2). Padding 20, or 32 from 640 px up (`:111`). Labelled by its heading (`:112`).

1. **Heading** h1 "New project" (`projects.newTitle`): Jersey 25, 32 px, line-height 1, weight 400, ink (`:115-117`).
2. **Subtitle**, 6 px below: "Give it a name and pick the size of its board.", Inter 14 px (line-height 20), muted (`:118`).
3. **Form**, 24 px below, a vertical stack with 24 px gaps (`:120`). Submitting it (Enter in the name field) creates the project (`:37-40`).
   - **Name field** (`:121-134`). Label "Name" (`projects.nameLabel`) in the field-label style: Inter 13 px, medium (500), ink (`:79`). On the right of the label row sits the counter hint `"{length}/40"` (e.g. "10/40"), Inter 12 px, muted, tabular digits, which updates as you type (`:123-124`). The input starts 8 px below the label (`container: mt-2`) and spans the full width, max 40 characters, autocomplete off. It's pre-filled with a suggested name ("Untitled N", D3 rules below), focused and fully selected when the screen appears (`:16-27`). The input look is in D5.6.
   - **Board size** radio group (`:136-165`). Legend "Board size" (`projects.sizeLabel`) in the field-label style, 8 px above the cards. The cards are a grid: **2 columns** below 640 px, **4 columns** from 640 up, with 12 px gaps (`:145`). Items are 16, 32, 64 and 128, each labelled `"N×N"` (`:31-33`; constants at `app/composables/pixelStitch/types.ts:86-90`: `PROJECT_NAME_MAX = 40`, `DEFAULT_CANVAS_SIZE = 32`, `CANVAS_SIZES = [16,32,64,128]`). The radio dot is hidden: the whole card is the item, and the hidden radio holds the focus, so the item draws the focus ring, a 2 px outline in `--tb-focus` offset 2, radius 6 (`:148`). Default selection: 32.
   - **Size card** (`app/components/Threadbare/SizeCard.vue:31-49`): full width, height **170**. Children stacked vertically and centred (both axes), gap 6, padding left/right 8, centred text. Solid 2 px ink border, radius 6, shadow 0 3 0 `--tb-shadow`, stitch, colour transition.
     - Unselected: background `--tb-control` #f8fafc, stitch `--tb-stitch-light`, hover background `--tb-hover`.
     - Selected: background `--tb-selected` #cde1e7, stitch `--tb-selected-stitch` (= tool colour #217d94).
     - Thumbnail: 64 × 64, white, 1 px `--tb-divider` border, radius 4, 4 px extra space below, clips its content (`SizeCard.vue:38-40`). It holds the size icon at 56 × 56 (`StartScreen.vue:161`).
     - Size label "16×16" etc.: Jersey 24 px, line-height 1, weight 400, tabular (`SizeCard.vue:41`).
     - Hint: Inter 12 px (line-height 16), muted (`SizeCard.vue:42`). Texts: 16 "Tiny icons and items", 32 "Characters and props", 64 "Detailed sprites", 128 "Big art and scenes" (`projects.sizeHint.*`, `i18n/locales/en.json:535-540`).
     - "Default" badge, only on 32: absolutely positioned 8 px from the top and right, padding 2 × 6, radius 4, background `--tb-track`, Inter 10 px semibold, line-height 1, ink (`SizeCard.vue:43-48`; `StartScreen.vue:157`).
   - **Size icon** (`app/components/PixelStitch/SizePreview.vue:1-25`): SVG, viewBox 72 × 72, no fill, stroke `currentColor` (ink). An outer square at x/y 4, 64 × 64, corner radius 4, stroke 3. Inside it, grid lines at stroke 1.5 and opacity 0.55. Cells per side = max(2, size / 8), so **2 / 4 / 8 / 16** cells for 16 / 32 / 64 / 128. Line positions = `4 + i*64/cells` for i = 1…cells−1, vertical and horizontal. Hidden from screen readers. It's an abstract icon on purpose, not a character (`SizePreview.vue:2-5,9-12`).
   - **Footer row** (`:167-178`). Below 640 px: a stack with 16 px gaps where children stretch (so the button is full width). From 640 up: a row, items centred, space-between. Left: "The size can't be changed once the project is created." (`projects.sizeLater`), Inter 12 px, muted, max width 380. Right: **Create project** button, primary (tool colour), leading lucide `plus` icon, content centred, `type=submit`, **disabled while the trimmed name is empty** (`:20,175`; test `pixel-stitch-projects.spec.ts:102-106`). Button look in D5.6.

Suggested name rule (`useToolProjects.ts:67-81`): take the translated pattern `projects.untitled` ("Untitled {n}" / "Sin título {n}" / "بلا عنوان {n}"), find the highest N among existing names matching it exactly, and suggest N+1. A new suggestion is made each time the screen comes back (`StartScreen.vue:16-18`). The first visit shows "Untitled 1", and after creating that, "Untitled 2" (test `pixel-stitch-projects.spec.ts:64-77`). Create trims the name and cuts it to 40 characters (`useToolProjects.ts:9-11,99-103`).

### 2. Your projects (`:183-244`)

A section labelled "Your projects", a vertical stack with 16 px gaps.

- **Header row**: h2 "Your projects" (`projects.listTitle`), Jersey 32 px, line-height 1, ink. On the far right sits a **count badge** with the number of saved projects: radius 4, background `--tb-track`, padding 2 × 8, Inter 12 px semibold, ink, no ring (`:81,184-189`).
- **List** (only when there are projects): vertical stack, gap 8, sorted by **last edited, newest first** (`useToolProjects.ts:60`). Each row is a `ThreadbareListRow` (`app/components/Threadbare/ListRow.vue:32-47`): min height 44, full width, children vertically centred, gap 10, padding left/right 12, ink text, background `--tb-control`, hover `--tb-hover`. It has the **sewn** edge (2 px **dotted** ink, radius 6, shadow 0 3 0) plus the stitch in `--tb-stitch-light`.
  - Row content is one big button that covers the whole row: its click area stretches 2 px past the row on every side and draws the focus ring as a 2 px solid outline in `--tb-focus`, offset 2, radius 6 (`StartScreen.vue:192-205`). Inside, left to right with 10 px gaps:
    1. **Size box** 28 × 28: centred number (canvas size), radius 3, 1 px `--tb-divider` border, white background, Inter 10 px semibold, muted, tabular (`:206-208`).
    2. **Name**: Jersey 20 px, line-height 1, truncated (`:209`).
    3. **Meta**, pushed to the far right: `"64×64 · Edited 5 minutes ago"`, Inter 13 px, muted, tabular, truncated. It shrinks 4× faster than the name, so on narrow screens the date gives way first (`:210-213`). The "Edited …" rules are in D7.3.
    4. **"Open" badge**, only if the project is open in a tab: radius 4, `--tb-track`, padding 2 × 6, Inter 10 px semibold, ink (`:214-221`).
  - Accessible name of the row button: "Switch to {name}" if it's open in a tab, otherwise "Open {name}" (`:203`). Clicking it loads the project into a tab, or switches to it if already open.
  - Trailing: **hold-to-confirm delete**, labelled "Delete {name}" (`:223-229`). It sits after the row button, so it stays above it and keeps its own clicks.
- **Empty state** (no projects): the same panel style as the New project card with padding 6 (`:232-243`). Inside is Nuxt UI `UEmpty`, naked variant: a lucide `layers` icon and the message "No projects yet. The ones you create show up here, even after you close their tab." at Inter 14 px, muted. Icon size and spacing are Nuxt UI defaults (**unverified**). The test reads "No projects yet." (`pixel-stitch-projects.spec.ts:67`).

### Hold-to-confirm delete (`app/components/HoldToConfirm.vue`)

- Button 32 × 32 (size md), radius 4 inside the tool, lucide `trash-2` icon at 16 px, ink, `--tb-hover` wash on hover (`HoldToConfirm.vue:145-165,205`). Disabled opacity 0.45.
- Pressing (left mouse button, or Space/Enter held) starts a **1000 ms** hold (`:16,90-96,103-119`). While holding: background error red at 8% (`#de1b41` @ 0.08), icon in error red. A rounded-square outline (stroke 2, radius 5, 1 px inside the button) draws itself in error red as progress goes from 0 to 100% (`:177-196`). The SVG is rotated −90°, which moves where the stroke starts. The exact start corner is **unverified**; use the top-left corner going clockwise.
- Releasing, the pointer leaving, blur, Esc, the window losing focus or the page being hidden all cancel and reset (`:98-101,121-129,131-134,167-173`).
- On reaching 100%, the closed outline stays for **160 ms**, then the delete runs (`:33-35,69-88`).
- **Short-press hint** (`:50-55,93-117,166-171,292-305`). A press released before **300 ms** (pointer up, or Space/Enter let go) with nothing confirmed means the person didn't know to hold, so the button teaches it. Letting go later, or the pointer leaving, blur and Esc, cancel quietly as before.
  - The button nudges sideways twice: translateX 0 → −3 px → 3 px → 0, 180 ms per pass, 2 passes.
  - The progress mark flashes to 20% and drains to 0 over 450 ms, ease-out-quint `cubic-bezier(0.22, 1, 0.36, 1)`: the outline (stroke-dashoffset 80 → 100) when icon-only, the background fill (scaleX 0.2 → 0 from the left) on a labelled button.
  - A bubble above the button (side top, 6 px gap, with an arrow) says `holdToConfirm.hint.delete` = "Hold to delete", or `holdToConfirm.hint.clear` = "Hold to clear" for controls that empty something (prop `action`, default `delete`). Background ink `--tb-ink`, white Inter 12 px semibold text, radius 4, no shadow. It fades in over 150 ms, stays **1800 ms**, then fades out. It never takes focus or pointer events; pressing anywhere (including the button again, to hold) or Esc closes it early. It is a Nuxt UI `UTooltip` anchored to the button through `reference`, opened only by this logic.
  - Screen readers: the live region says the hint text while the bubble shows, so it is announced once; another tap in that time doesn't change the text and isn't read again.
  - Reduced motion: no nudge and no flash; the bubble still appears (the app's global reduced-motion rule makes its fade instant).
- Screen readers: the accessible name is the label ("Delete Untitled 1"). The description is `holdToConfirm.instruction` = "Hold for one second to {action}." with the label as `{action}` (`:37-38,149,207`). A polite live region says "Holding", then "Confirmed", and never a percentage (`:39-46,208`).
- Deleting closes the project's tab if it's open and removes its storage (`useToolProjects.ts:158-165`; test `pixel-stitch-projects.spec.ts:218-235`).

### 3. Examples (`:246-272`)

Below the user's projects and quieter than them: the user's own work outranks helpers.

- Section labelled by its heading, vertical stack, gap 8, test id `examples`.
- Heading h2 "Examples" (`projects.examplesTitle`) in the field-label style (Inter 13 px medium, ink), **not** Jersey (`:250-252`).
- Plain list, no gaps. One button per example, in this order: **Frayed Frog, Bobbin Bat, Book Worm, Yarn Fairy** (`app/composables/pixelStitch/examples.ts:16-21`). Example names are proper names and aren't translated.
- Button: ghost, neutral, full width (block), content left-aligned, gap 10, padding left/right 8, ink, hover `--tb-hover` (`:255-264`). Height follows button size md (34). Leading: thumbnail image 28 × 28, radius 3, 1 px divider border, white background, **nearest-neighbour** scaling (`:265-267`). The thumbnails are 43–56 px PNGs in `app/assets/pixel-stitch/examples/`. Then the name in **Inter 14 px regular (400)**, overriding the button's Jersey (`:268`).
- Accessible name: "Open a copy of {name}" (`projects.openExample`) (`:261`). Clicking one shows a spinner on that button and disables all four until it's done (`:45-55,259-260`). The example then opens as a **new** project (a copy), so the bundled one is never drawn over (`:44`; tests `tests/e2e/pixel-stitch-examples.spec.ts:27-53`).

### 4. Footer: desktop app only (`:274-288`)

Shown only when `isDesktop` (`:83-87`; `nuxt.config.ts:10-18,85-86`). The web has no language control and no version here (test `tests/e2e/web-pixel-stitch-start-screen.spec.ts:9-16`). For a Godot editor plugin, decide whether this footer is needed at all: the editor has its own language setting (Godot mapping notes, D10).

- Row that wraps, items centred, space-between, gap 16.
- Left: a horizontal field, label "Language" (`desktop.language`) in the field-label style, 12 px gap, then a select **176 px wide** with a leading lucide `languages` icon. Its options are the native names: "English", "Español", "العربية" (`nuxt.config.ts:61-68`). Choosing one saves it and switches the whole tool at once (`StartScreen.vue:89-99`; `app/composables/pixelStitch/locale.ts:5-31`). Accessible role combobox, named "Language" (tests `tests/desktop/language-and-version.spec.ts:37-73`).
- Right: "Version {version}" (`desktop.version`), Inter 12 px, muted, tabular. The value is `package.json`'s version.
- Startup language on desktop: the saved choice if any, else the system language. Any `es*` gives Spanish, any `ar*` gives Arabic, everything else English (`locale.ts:13-27`; tests `language-and-version.spec.ts:110-158`).

---

## D4. Colour tokens

There is **one theme: light**. The tool ignores the platform's dark mode, and its Nuxt UI colours are pinned to these values (`threadbare.css:82-108`; test `pixel-stitch-threadbare.spec.ts:39-65`). All tokens are defined at `threadbare.css:44-80`. Mixed colours are computed in sRGB and rounded, so allow ±1 per channel.

| Token | Value | Hex (opaque) | Used for |
|---|---|---|---|
| `--tb-ink` | `#161c2e` | #161c2e | text, outlines, header background |
| `--tb-muted` | `#364356` | #364356 | secondary text, inactive tab text, dashed empty outlines |
| `--tb-panel` | `#ffffff` | #ffffff | panels, cards, active tab, thumbnails, page background |
| `--tb-control` | `#f8fafc` | #f8fafc | control/row/card fill |
| `--tb-stage` | `#f1f5f9` | #f1f5f9 | stage grey; pressed slider thumb |
| `--tb-tab` | = `--tb-stage` | #f1f5f9 | inactive tab, "+" button |
| `--tb-track` | `#e2e8f0` | #e2e8f0 | badges, chips, slider track |
| `--tb-divider` | `#cad5e2` | #cad5e2 | thin borders, panel dividers |
| `--tb-stitch-light` | = `--tb-divider` | #cad5e2 | stitch on cards, rows, panels |
| `--tb-stitch-dark` | `rgb(22 28 46 / 0.35)` | ≈ #adb0b6 over white | stitch on neutral buttons |
| `--tb-tool` | `#217d94` | #217d94 | **the tool colour** (teal): primary buttons, focus, selection |
| `--tb-on-tool` | `#ffffff` | | text on the tool colour |
| `--tb-on-tool-stitch` | `rgb(255 255 255 / 0.6)` | | stitch on primary buttons |
| `--tb-tool-hover` | ink 8% + tool 92% | #20758c | primary hover |
| `--tb-tool-pressed` | ink 16% + tool 84% | #1f6d84 | primary pressed |
| `--tb-selected` | tool 20% + control 80% | #cde1e7 | selected fill (card, row, chip) |
| `--tb-selected-stitch` | = `--tb-tool` | #217d94 | stitch on selected things |
| `--tb-hover` | tool 10% + control 90% | #e3eef2 | hover wash everywhere |
| `--tb-focus` | = `--tb-tool` | #217d94 | focus ring |
| `--tb-shadow` | `rgb(22 28 46 / 0.14)` | ≈ #dedfe2 over white | hard drop shadow |
| `--tb-knit` | `rgb(22 28 46 / 0.03)` | ≈ #f8f8f9 over white | knit V stitches |
| `--tb-patch` | `rgb(22 28 46 / 0.45)` | ≈ #9699a1 over white | dashed patch stitch around the board |
| `--tb-outline-style` | `dotted` | | outline style of controls (D5.2) |

Contrast of white text on the tool colour (WCAG, computed): 4.74 at rest (#217d94), 5.27 on hover and 5.87 pressed. The hover and pressed values match the CSS comment, "5.3 and 5.9" (`threadbare.css:61-62`). All three clear 4.5:1. Muted on white is 10.0:1 and ink on white 16.9:1.

The tool colour is **one token**: everything that says "this tool" derives from it (`threadbare.css:56-58`). A test swaps it and expects the primary button, the focus ring and `--tb-selected-stitch` to follow (`pixel-stitch-threadbare.spec.ts:67-91`). In Godot, keep `tool` as a single Theme constant/colour and compute the derived colours from it in code (`ink.lerp`/`Color.lerp`), never as hand-picked hex values.

Other colours that show up inside the tool:

| Name | Value | Use | Source |
|---|---|---|---|
| error | `#de1b41` | hold-to-delete (as the token `--tb-danger`, `threadbare.css`), error notices | `main.css:100`, `threadbare.css:89`, test `pixel-stitch-threadbare.spec.ts:64` |
| secondary (cornflower-500) | `#6556f0` | onion skin "previous" frame outline | `main.css:35`, `FrameTile.vue:37` |
| teal-500 | `#00bba7` | onion skin "next" frame outline | `main.css:48`, `FrameTile.vue:38` |
| info / warning / success | `#0084d1` / `#e07100` / `#55852e` | Nuxt UI semantic colours (toasts) | `main.css:61,74,87` |
| text-dimmed | `#62748e` | Nuxt UI dimmed text | `threadbare.css:93` |
| modal backdrop | `rgb(22 28 46 / 0.45)` | behind windows | `app/theme/threadbare/modal.ts:6` |
| checkerboard | `#e2e8f0` / `#f8fafc`, 13 px tile (2 squares a side) | see-through swatches | `Swatch.vue:25-34` |

---

## D5. Edges, shadows, radii, surfaces

### D5.1 Radii

| Thing | Radius |
|---|---|
| Cards, panels, buttons, inputs, list rows, size cards, frame tiles, menus, modals | 6 |
| Tabs (top corners only), the "+" button | 5 |
| Badges, chips, tooltips, ghost buttons, slider track, thumbnails in size cards/frame tiles | 4 |
| Small size box, example thumbnail, swatches, palette column ends | 3 |
| Stitch line corners | 2 |

### D5.2 "Sewn" edge (controls) (`threadbare.css:181-189`; Nuxt UI version `app/theme/threadbare/shared.ts:6-8`)

- Border 2 px, **dotted**, ink. Figma draws it as a tight dash, **2 on / 1 off**. CSS can't set a border's dash pattern, so it uses `dotted` (`threadbare.css:77-80`). Draw 2-on/1-off in Godot, since that's the design.
- Radius 6.
- Hard shadow: offset (0, 3), **no blur, no spread**, `--tb-shadow`.
- Applies to: buttons (non-ghost), inputs, selects, list rows, switches, slider thumbs (shadow 0 2 0 there) and button groups.
- **Cards, panels, size cards, frame tiles, tooltips, menus and modals use a solid 2 px ink border instead.** Rule: "Control outlines are dotted, cards/panels/windows solid" (`StartScreen.vue:77`, `SizeCard.vue:28-30`).

### D5.3 "Stitch" (the dashed thread inside an edge) (`threadbare.css:164-179`)

Precise geometry, measured from the element's **outer** (border-box) edge:

- The element has a 2 px border. A layer is placed `inset: 2px` from the **padding box**, so its outer edge is **4 px inside the outer edge** of the element.
- On that layer, a rounded rectangle path runs exactly along its edge (corner radius 2), stroked **3 px wide** and centred on the path. Only the inner half is kept (the mask clips the outer half), so the visible line is **1.5 px wide**, occupying 4.0–5.5 px in from the outer edge.
- Dash pattern **4 on, 3 off** (period 7 px), in CSS pixels at any element size (no stretching). As with SVG `rect`, the dash starts at the top edge just right of the top-left corner (x = 2) and runs clockwise.
- Colour: `--tb-stitch-color`, which defaults to `--tb-stitch-dark`. Per element:

| Element / state | Stitch colour |
|---|---|
| Neutral button (solid/outline/soft/subtle) | `--tb-stitch-dark` rgba(22,28,46,0.35) (`button.ts:33-38`) |
| Primary (solid) button, and other solid colours | `--tb-on-tool-stitch` rgba(255,255,255,0.6) (`button.ts:39-44,52-56`) |
| Selected control (primary outline/soft/subtle), selected size card, selected list row | `--tb-selected-stitch` (tool colour) (`button.ts:45-51`, `SizeCard.vue:35`, `ListRow.vue:36`) |
| Unselected size card, list row, start-screen panels | `--tb-stitch-light` #cad5e2 (`SizeCard.vue:36`, `ListRow.vue:37`, `StartScreen.vue:78`) |
| A part inside a button group | `--tb-stitch-light`, inset 0 (the stitch hugs the part's own 2 px-radius box) (`button.ts:66-77`) |
| Ghost/link buttons, inputs, frame tiles | **no stitch** (`button.ts:7`, `input.ts:5-10`, `FrameTile.vue:4-5`) |

### D5.4 Knit ground (`threadbare.css:191-209`, used by `app/components/Threadbare/Stage.vue:15`)

- Base fill `--tb-panel` (white).
- Over it, a repeating tile **25 × 12.5 px** of V stitches in `--tb-knit` (ink at 3%). Tile path (viewBox 0 0 25 12.5): three polylines `M0,-12.5 L12.5,0 L25,-12.5`, `M0,0 L12.5,12.5 L25,0`, `M0,12.5 L12.5,25 L25,12.5`. Stroke **2.1**, round joins, no fill, clipped to the tile. Each row is a line of downward-pointing Vs 25 px wide and 12.5 px tall, and rows stack every 12.5 px with no horizontal offset. The tile starts at the stage's top-left corner (0,0) and doesn't move when content scrolls.
- In Godot: bake a 50 × 25 texture (2× for crispness) or use a tiny `canvas_item` shader (works in GL Compatibility). Draw it with `TextureRect` `stretch_mode = TILE` at 0.5 scale or with `texture_repeat` enabled.

### D5.5 Patch stitch around the board (`threadbare.css:211-217`)

The board gets an ink 2 px ring drawn **outside** it (box-shadow spread 2), plus a **2 px dashed** outline in `--tb-patch` placed **6 px** outside the board's edge (so 4 px beyond the ink ring). Neither changes the board's size. The CSS `dashed` dash length is browser-defined (**unverified**; Chromium draws roughly 6 on / 6 off at 2 px width). Detailed with the board in its own part.

### D5.6 Controls (Nuxt UI, themed in `app/theme/threadbare/*.ts`)

**Buttons** (`button.ts`):

| Size | Height | Padding x | Gap | Font (Jersey 25, weight 400, line-height 1) | Icon |
|---|---|---|---|---|---|
| xs | 26 | 8 | 4 | 16 px | 14 |
| sm | 30 | 12 | 6 | 18 px | 14 |
| md (default) | 34 | 12 | 6 | 18 px | 14 |
| lg | 38 | 14 | 8 | 20 px | 16 |
| xl | 42 | 16 | 8 | 20 px | 16 |

Icon-only buttons are square at their height (`button.ts:60-65`).

States:
- Neutral: fill `--tb-control`, ink text, hover/press `--tb-hover`.
- Primary: fill tool colour, white text, hover `--tb-tool-hover`, press `--tb-tool-pressed`.
- Selected: `--tb-selected` fill that doesn't change on hover.
- **Pressed**: the button moves down 3 px and its shadow moves inside as an inset top shadow (0 3 0 `--tb-shadow`), so it reads as pushed in (`button.ts:14-16`). Background, translation and shadow animate (Nuxt UI default duration, **unverified**, ~150 ms).
- Disabled: opacity **0.45** (`shared.ts:13`) with the fill unchanged.
- Button groups (`field-group.ts`): one sewn outline around the group, 2 px inner padding, control fill. The parts are 26 px high, transparent, and each carries the light stitch. A 1 × 15 px ink rule sits between adjacent parts, which are 5 px apart (`button.ts:66-77`).

**Inputs / selects** (`input.ts`):
- Sewn (dotted) edge, **no stitch**, `--tb-control` fill.
- Value text Inter **13 px medium**, ink. Placeholder: muted at 70%.
- Heights: xs 26, sm 30, md 34, lg 38, xl 38.
- Focus: the same 2 px tool-colour ring, offset 2 (`shared.ts:10-11`).

**Floating surfaces** (menus, select lists, popovers) (`shared.ts:15-19`, `menu.ts`):
- Radius 6, **solid** 2 px ink border, white, shadow 0 3 0.
- Items: Inter 14 px medium, ink. The highlighted item gets a `--tb-hover` wash with radius 4.
- Menu group labels: Jersey 16 px. Separators: `--tb-divider`.

**Tooltip** (`menu.ts:18-24`): radius 4, solid 2 px ink border, white, ink, Inter medium, shadow 0 3 0. Text size and padding are Nuxt UI defaults (**unverified**: about 12 px text, 4 × 8 padding).

**Modal** (`modal.ts`):
- Box: radius 6, 2 px ink border, white, deeper shadow **0 6 0**, 2 px `--tb-divider` rules between header, body and footer.
- Header and footer padding 16 × 24, body 24. Title Jersey 24 px. The close button sits in the header row.
- Backdrop: ink at 45%.

**Switch** (`switch.ts`): track 36 × 20 (per its comment), 2 px dotted ink, shadow 0 3 0. Fill is `--tb-control` off and the tool colour on. Thumb white with a 2 px ink ring. Label Jersey 18 px.

**Slider** (`slider.ts`): track 8 px high, `--tb-track`, radius 4. Filled range in the tool colour. Thumb 16 × 16, white, 2 px dotted ink, shadow 0 2 0, hover `--tb-hover`, pressed `--tb-stage`.

### D5.7 Other primitives (visual only; behaviour is covered in other parts)

- **Panel** (`app/components/Threadbare/Panel.vue:16-28`): white, ink text, a 2 px `--tb-divider` rule on the one side facing the stage.
- **Panel header** (`PanelHeader.vue:16-21`): min height 30, title and action space-between. Title Jersey **22 px**, line-height 1, letter-spacing 0.44 px, ink, heading level 2/3/4 as needed.
- **Stage** (`Stage.vue:15`): the knit ground, filling the available space.
- **Swatch** (`Swatch.vue`): 26 × 26, radius 3.
  - Filled: 1.5 px solid ink border, shadow 0 3 0.
  - Selected: 1.5 px ink border, then a 2 px white gap, then a 2 px ink ring outside it.
  - Empty: 1.5 px **dashed** `--tb-muted` border, hover wash.
  - Drop target: 2 px dashed tool colour on `--tb-selected`.
  - Partial alpha: drawn over the 13 px checkerboard.
  - Focus: 2 px tool ring, offset 2.
- **Palette** (`Palette.vue`): one column per colour, each 26 px wide, spread across the width with at least 2 px between columns. Rows: tone 0 is 14 px tall, tone 1 (the colour itself) 20 px, the others 14 px. Each column has 1.5 px ink sides, a top border with 3 px top radius on the first row, and a bottom border with 3 px bottom radius plus shadow 0 3 0 on the last row. Selected cell: inset rings, 2 px white then 2 px ink. Focused cell: 2 px white then 2 px tool colour.
- **Frame tile** (`FrameTile.vue`): 104 × 116, padding 6, gap 4, solid 2 px border, radius 6, shadow 0 3 0, **no stitch**.
  - Thumbnail 76 px tall, white, 1 px divider, radius 4.
  - Label row 24 px: Inter 12 px, tabular, medium muted (semibold ink when selected).
  - Border: ink by default and when selected (with `--tb-selected` fill), cornflower #6556f0 for "previous", teal #00bba7 for "next".
  - "Add" tile: 1.5 px dashed `--tb-muted`, no shadow.

---

## D6. Typography

Families (`app/assets/css/main.css:1,13`; `threadbare.css:14-16,108`):
- **Jersey 25** (Google Fonts, single weight 400): titles and control labels.
- **Inter** (400/500/600/700): body text and **every number readout**, even on a control (FPS value, zoom %, brush size, opacity). Test: `pixel-stitch-threadbare.spec.ts:93-115`.

The web loads both from Google Fonts. The desktop build bundles them offline (`nuxt.config.ts:110-131`). A Godot plugin should ship the TTF/WOFF2 files (both are OFL) with the addon.

| Use | Font | Size / line-height | Weight | Colour | Source |
|---|---|---|---|---|---|
| Start screen h1 "New project", h2 "Your projects" | Jersey | 32 / 1.0 | 400 | ink | `StartScreen.vue:115,185` |
| Modal title | Jersey | 24 / 1.0 | 400 | ink | `modal.ts:10` |
| Size card label "32×32" | Jersey | 24 / 1.0 | 400, tabular | ink | `SizeCard.vue:41` |
| Panel header ("Colour", "Layers") | Jersey | 22 / 1.0, tracking 0.44 | 400 | ink | `PanelHeader.vue:17` |
| Project row name | Jersey | 20 / 1.0 | 400 | ink | `StartScreen.vue:209` |
| Button lg/xl | Jersey | 20 / 1.0 | 400 | — | `button.ts:28-29` |
| Tab label | Jersey | 19 / 1.0 (start tab) | 400 | active ink / inactive muted | `Threadbare/ProjectTabs.vue:146,183` |
| Button sm/md, switch label | Jersey | 18 / 1.0 | 400 | — | `button.ts:26-27`, `switch.ts:14` |
| Button xs, menu group label | Jersey | 16 / 1.0 | 400 | — | `button.ts:25`, `menu.ts:9` |
| Header tool name | Jersey | 13 / 1.0 | 400 | white + shadow | `VoidHeader.vue:42` |
| Subtitle, empty message, example name | Inter | 14 / 20 | 400 | muted (examples ink) | `StartScreen.vue:118,240,268` |
| Menu/select item | Inter | 14 | 500 | ink | `shared.ts:19` |
| Rename field | Inter | 14 | 500 | ink | `Threadbare/ProjectTabs.vue:129` |
| Field label, Examples heading | Inter | 13 | 500 | ink | `StartScreen.vue:79` |
| Input value | Inter | 13 | 500 | ink | `input.ts:7` |
| Row meta "64×64 · Edited …" | Inter | 13 | 400, tabular | muted | `StartScreen.vue:211` |
| Size hint, "can't be changed" note, name counter, version | Inter | 12 / 16 | 400 (counter/version tabular) | muted | `SizeCard.vue:42`, `StartScreen.vue:124,168,287` |
| Count badge | Inter | 12 / 16 | 600 | ink | `StartScreen.vue:81,188` |
| Frame tile number | Inter | 12 | 500 (600 selected), tabular | muted (ink selected) | `FrameTile.vue:61-62` |
| Tab size chip | Inter | 11 / 1.0 | 600, tabular | see D2 | `Threadbare/ProjectTabs.vue:153` |
| Size box in row, "Open" badge, "Default" badge | Inter | 10 (badge line-height 1) | 600 (size box tabular) | muted / ink | `StartScreen.vue:206,220`, `SizeCard.vue:45` |

"Tabular" means `font-variant-numeric: tabular-nums` (Inter `tnum`). In Godot, set it with `FontVariation.opentype_features = {"tnum": 1}`.

---

## D7. Languages

Three locales: `en` English, `es` Español, `ar` العربية. All three are **left-to-right** (`nuxt.config.ts:56-69`). Arabic covers only Pixel Stitch (on the web, the platform around it falls back to English). Every key exists in all three files: 239 keys each, and `strings.csv` was generated from them with a check that every cell round-trips (`i18n/locales/en.json:319` `pixelStitch` block; projects at `en.json:520-553`, desktop at `en.json:554-563`; `ar.json:2` onwards, projects at `ar.json:203`, desktop at `ar.json:237`).

### D7.1 Placeholders and plurals in the strings

- Placeholders are `{name}`, `{size}`, `{n}`, `{count}`, `{fps}`, `{when}`, `{version}`, `{action}`, `{value}`, `{width}`, `{height}`, `{columns}`, `{rows}`, `{file}` and `{color}`. They match across all three languages (checked). Godot's `String.format({"name": …})` uses the same `{key}` syntax, so `tr(key).format(dict)` works unchanged.
- **Two keys use vue-i18n plural syntax**, "one | other" separated by `" | "`: `pixelStitch.frames.count` and `pixelStitch.export.framesAtFps`. vue-i18n picks the first form when count == 1 and the second otherwise, in **every** language including Arabic (the Arabic strings also give only two forms). Split on `" | "` in code. Don't rely on the CSV importer's plural support.
- `ar` `export.framesAtFps` wraps `{fps} FPS` in Unicode isolates U+2066 (LRI) … U+2069 (PDI), so "12 FPS" stays in Latin order inside the Arabic sentence (`ar.json:258`). Keep these invisible characters; the CSV preserves them.

### D7.2 Digits

**Western (Latin) digits everywhere, in every language.** Numbers are set in Inter, which has no Arabic-Indic digits (`StartScreen.vue:59-61`). In Godot, never pass numbers through `TranslationServer.format_number()` or `TextServer.format_number()`, which would turn them into Arabic-Indic digits for `ar`. Use `str()`/`String.num()`.

### D7.3 "Edited …" (`StartScreen.vue:61-71`)

```
minutes = round((now - updatedAt) / 60000)
if minutes < 1:  "Edited just now"                       (projects.editedJustNow)
elif minutes < 60: edited(rtf(-minutes, minute))
else hours = round(minutes / 60)
  if hours < 24: edited(rtf(-hours, hour))
  else: edited(rtf(-round(hours / 24), day))             (no weeks/months/years: "400 days ago")
edited(x) = projects.edited with {when}=x  →  "Edited {when}" / "Editado {when}" / "عُدّل {when}"
```

`rtf` is `Intl.RelativeTimeFormat("<locale>-u-nu-latn", {numeric: "auto"})`. Godot has no equivalent, so build a table. These outputs come from ICU 78 (Node 24). Browsers use the same CLDR data, but check the strings against one running browser before shipping (**unverified** against WebKit/Tauri).

| | minute | hour | day |
|---|---|---|---|
| en, 1 | 1 minute ago | 1 hour ago | **yesterday** |
| en, n | n minutes ago | n hours ago | n days ago |
| es, 1 | hace 1 minuto | hace 1 hora | **ayer** |
| es, 2 | hace 2 minutos | hace 2 horas | **anteayer** |
| es, n | hace n minutos | hace n horas | hace n días |
| ar, 1 (one) | قبل دقيقة واحدة | قبل ساعة واحدة | **أمس** |
| ar, 2 (two) | قبل دقيقتين | قبل ساعتين | **أول أمس** |
| ar, few (n%100 in 3–10) | قبل n دقائق | قبل n ساعات | قبل n أيام |
| ar, many (n%100 in 11–99) | قبل n دقيقة | قبل n ساعة | قبل n يومًا |
| ar, other (e.g. 100–102) | قبل n دقيقة | قبل n ساعة | قبل n يوم |

Note "1 minute ago" (not "a minute ago") with `numeric: auto`: only day ±1/±2 has special words. The Arabic one and two forms contain no digit. Examples: en "Edited yesterday", es "Editado hace 3 horas", ar "عُدّل قبل 5 دقائق".

### D7.4 Arabic rules

- **The layout never mirrors.** `dir` stays `ltr` everywhere, no element has `dir="rtl"`, and the root's computed direction is `ltr` (tests `tests/e2e/web-pixel-stitch-arabic.spec.ts:15-37`, `tests/desktop/language-and-version.spec.ts:25-29,80-97`). Rows, grids, sliders, tab order and icon positions stay as in English. The Create button keeps its right edge (`web-pixel-stitch-arabic.spec.ts:24-27`), and the h1 text starts at the same x as the English one (`language-and-version.spec.ts:96`).
- **Each piece of text sets its own direction** from its first strong letter (`unicode-bidi: plaintext` on every element, `threadbare.css:131-154`). So an Arabic sentence reads right-to-left inside its box, while a learner's Latin project name or "Ctrl+C" keeps its order.
- **Alignment stays left** (`text-align: left` on the root, and on inputs too), so start-aligned text doesn't jump to the right. Centred text stays centred (`threadbare.css:136-149`).
- **Fonts swap only for Arabic letters** (`threadbare.css:111-129`):
  - Display: `'Jersey 25', 'Changa', 'Noto Sans Arabic', ui-sans-serif, system-ui, sans-serif`.
  - Body: `'Inter', 'Noto Sans Arabic', ui-sans-serif, system-ui, sans-serif`.
  - Jersey and Inter have no Arabic glyphs, so Arabic letters fall through to **Changa SemiBold (600, the only weight loaded)** for titles/labels and **Noto Sans Arabic (400–700)** for body. Digits, hex codes and Latin names keep Jersey/Inter (test `language-and-version.spec.ts:120-137`).
  - Only the Arabic subsets are loaded (`nuxt.config.ts:30-41`), and only inside the tool: pages outside load neither font (`web-pixel-stitch-arabic.spec.ts:46-55`).
  - In Godot, give the Jersey `FontFile` a fallback list [Changa-SemiBold, NotoSansArabic] and the Inter `FontFile` a fallback [NotoSansArabic]. Set them on the plugin's Theme only, and keep them always attached (harmless for en/es).
- **Not translated in Arabic**:
  - The default layer name **"Layer 1"** (and "Layer N"), which is data, not UI text (`app/composables/pixelStitch/project.ts:18`, `spriteSheet.ts:71`, `usePixelStitch.ts:324`).
  - Product names ("Threadbare Pixel Stitch", the header's "Pixel Stitch").
  - Example names.
  - "FPS" inside `export.framesAtFps`.
- **Translated in Arabic**: the standalone FPS label `preview.fps` is "السرعة" ("speed") (`ar.json:109`).
- The tool's root carries `lang` (and on desktop `<html lang>` too, `app/desktop/index.vue:8-11`), so screen readers switch voice. A test expects `lang="ar"` on the root (`web-pixel-stitch-arabic.spec.ts:31-32`).

### D7.5 Language switching

The web uses the platform's account menu. Desktop uses the start-screen footer. Either way the whole tool switches at once: start screen, tab bar and button labels (`language-and-version.spec.ts:40-52`). On desktop the choice persists in the tool's own storage under key `pixel-stitch-locale` (`locale.ts:5-7`).

---

## D8. Icons

### D8.1 Pixel icons (`app/assets/icons/pixel/*.svg`, drawn by `app/components/PixelStitch/PixelIcon.vue`)

Each file is a **horizontal sprite sheet** of 16 × 16 frames (`shape-rendering: crispEdges`, hard-coded colours such as `#111111` outlines, blues, pinks and greys, never `currentColor`). The frame count is width / 16 (`PixelIcon.vue:12-19`). Shown at **32 × 32** (2×, nearest-neighbour) (`PixelIcon.vue:32`; `Toolbar.vue:65`). Hidden from screen readers; the button around it carries the name.

Animation: at rest it shows frame 0. While the pointer is over the icon or its button, or the button has keyboard focus, it plays the frames in steps (no tweening), **200 ms per frame**, looping. With reduced motion it never plays (`PixelIcon.vue:37-53`).

| File | Frames | Used for | Source |
|---|---|---|---|
| `pencil.svg` | 2 | Pencil tool | `Toolbar.vue:13,95` |
| `eraser.svg` | 4 | Eraser tool | `Toolbar.vue:14,95` |
| `fill.svg` | 4 | Fill (bucket) tool | `Toolbar.vue:15,95` |
| `replace.svg` | 4 | Replace colour tool | `Toolbar.vue:16,95` |
| `select.svg` | 5 | Select tool | `Toolbar.vue:17,95` |
| `scissors.svg` | 2 | Remove background | `Toolbar.vue:21,143` |
| `flip-horizontal.svg` | 2 | Flip horizontally | `Toolbar.vue:22,143` |
| `flip-vertical.svg` | 2 | Flip vertically | `Toolbar.vue:23,143` |
| `trash.svg` | 2 | Clear menu (clear layer / all layers) | `Toolbar.vue:157` |
| `grid.svg` | 4 | Grid toggle, shown while the grid is on | `Toolbar.vue:180` |
| `grid-off.svg` | 4 | Grid toggle, shown while the grid is off | `Toolbar.vue:180` |

(`PixelIcon.stories.ts` calls `replace` "the longest sheet: four frames", but `select.svg` is 80 px wide, so 5 frames.) In Godot: import each SVG at scale 1 into a `Texture2D` with filter Nearest, use `AtlasTexture` regions of 16 × 16, scale 2×, and drive the frame from a `Timer` while hovered or focused. Alternatively, convert to `SpriteFrames` and use an `AnimatedSprite2D`/`TextureRect`.

### D8.2 Lucide icons used in Part D's scope

`plus` (Create, "+" tab), `x` (close tab), `sparkles` (start tab, 14 px), `trash-2` (hold-to-delete, 16 px), `layers` (empty list), `languages` (language select). Nuxt UI's own select chevron (`chevron-down`) and the loading spinner also appear. Button icons are 14 px for sizes xs–md and 16 px for lg–xl (`button.ts:20-29`). Lucide is ISC-licensed. In Godot, ship the SVGs needed and recolour them with `modulate` or Theme icon colours (stroke `currentColor` maps to ink, or to white on primary).

---

## D9. Layout and responsiveness

- Breakpoint: **640 px** (`sm`) is the only one on the start screen. Below it: side padding 16, card padding 20, size cards in **2 columns**, and the hint stacked over a full-width Create button. From 640 up: side padding 24, card padding 32, **4 columns**, and the hint and button on one row (`StartScreen.vue:105,111,145,167`). For the Godot plugin, use the panel's own width (not the window's) as the switch: a `GridContainer.columns` of 2 or 4 and an `HBoxContainer`/`VBoxContainer` swap.
- The column is capped at 760 and centred, and the screen scrolls vertically under a fixed knit ground.
- Tab strip: tabs 120–240 px wide, never squashed, scrolling sideways.
- Project row: the name truncates last and the meta truncates first (shrink factor 4 vs 1).
- Editor layout at 1280 × 800 with the animation drawer open: the right column scrolls so Layers stays reachable (test `tests/e2e/pixel-stitch-layout.spec.ts:20-35`). Covered in the workspace part.

---

## D10. Accessibility

Names, roles and keyboard behaviour worth keeping (tests rely on them, and they map onto Godot's `accessibility_name`/`tooltip_text` and focus neighbours):

| Element | Role / name | Source |
|---|---|---|
| Tab strip | nav + tablist "Open projects" | `Threadbare/ProjectTabs.vue:109,112` |
| Project tab | tab "{name}, {size}×{size}", aria-selected, roving tabindex | `Threadbare/ProjectTabs.vue:140-145` |
| Start tab | tab, selected, text "New project" | `Threadbare/ProjectTabs.vue:180-186` |
| Close tab | button "Close {name}"; start tab: "Close the new project tab" | `Threadbare/ProjectTabs.vue:166,194` |
| "+" | button "New project" | `Threadbare/ProjectTabs.vue:209` |
| Rename field | textbox "Project name" | `Threadbare/ProjectTabs.vue:126` |
| Start screen | tabpanel | `Tool.vue:25` |
| New project heading | h1 "New project"; card labelled by it | `StartScreen.vue:112,115` |
| Name | textbox "Name" | `StartScreen.vue:122` |
| Sizes | radiogroup "Board size", radios "16×16"… | `StartScreen.vue:136-139` |
| Create | button "Create project", disabled when the name is empty | `StartScreen.vue:170-177` |
| Your projects | region "Your projects", h2 | `StartScreen.vue:183-186` |
| Row button | "Open {name}" / "Switch to {name}" | `StartScreen.vue:203` |
| Delete | button "Delete {name}", description "Hold for one second to …", live status "Holding"/"Confirmed", or "Hold to delete" after a short press | `HoldToConfirm.vue:148-149,207-208` |
| Examples | region labelled by h2 "Examples"; buttons "Open a copy of {name}" | `StartScreen.vue:249-261` |
| Language (desktop) | combobox "Language" | `StartScreen.vue:275-285` |
| Logo | img "Threadbare" | `VoidHeader.vue:32` |

Decorative images and icons are hidden from assistive tech: size icon, tab size chip, example thumbnails (`alt=""`) and pixel icons.

**Focus ring** (one rule everywhere): 2 px **solid** outline in `--tb-focus` (the tool colour), **2 px outside** the control, following its radius, shown only for keyboard focus (`:focus-visible`) (`shared.ts:10-11`). Exceptions:
- Tabs and the "+" button draw it **4 px inside**, because the strip clips anything outside (`Threadbare/ProjectTabs.vue:135-137,146,183,210`).
- Palette cells draw it inset as 2 px white + 2 px tool colour (`Palette.vue:101-107`).
- The radio card shows it on the card item (radius 6) (`StartScreen.vue:146-148`).
- Project rows show it on the stretched click area (`StartScreen.vue:202`).

A test drives Tab to the Save button and checks the outline colour follows `--tb-tool` (`pixel-stitch-threadbare.spec.ts:79-87`).

**Motion**: pixel icons respect reduced motion (D8.1). Pressed buttons move 3 px down. Colour transitions on hover are short (Nuxt UI default, **unverified**).

---

## D11. Godot mapping notes

**Where it lives.** Make Pixel Stitch an `EditorPlugin` with `_has_main_screen() = true`, so it gets its own top-bar workspace next to 2D/3D/Script. The board needs the full centre area, and a dock is too narrow for the start screen's 760 px column and the three-column editor. Return "Pixel Stitch" from `_get_plugin_name()` and the logo/thread icon from `_get_plugin_icon()`. Add the root `Control` under `EditorInterface.get_editor_main_screen()` in `_enter_tree`, and toggle its visibility in `_make_visible`. Inside it, the Void header plays the role of the tab bar. Don't also add a dock.

**Theme.** One `Theme` resource set on the plugin's root Control only, never on the editor, so the editor keeps its own look. That matches "the look reaches only what sits inside the scope". Popups (`PopupMenu`, `OptionButton` lists, `TooltipPanel`, `AcceptDialog`) are separate windows: assign the same Theme to them explicitly, or parent them under the root and check that `theme` propagates. This replaces the portal in `Scope.vue:11-15`. Keep tokens as Theme constants/colours in a type variation such as `TB`. Compute derived colours (`hover`, `pressed`, `selected`) from `tool` in a script, so changing `tool` recolours everything.

**Styleboxes.**
- *Solid card/panel*: `StyleBoxFlat`, `bg_color` panel, `border_width_* = 2`, `border_color` ink, `corner_radius_* = 6`, `shadow_color` (22,28,46,0.14), `shadow_offset = (0,3)`, `shadow_size = 0` (**unverified**: if Godot skips the shadow at size 0, use `shadow_size = 1` or stack a second offset StyleBoxFlat; the edge must stay hard with no blur), `anti_aliasing` on.
- *Sewn (dotted) control edge* and the *stitch*: `StyleBoxFlat` can't dash. Two options:
  1. `StyleBoxTexture` nine-patch: a texture with the 2-on/1-off ink border and the 4-on/3-off stitch baked in, `axis_stretch_horizontal/vertical = TILE_FIT`, margins 6 px. Bake one texture per stitch colour (light, dark, white-60%, tool), or bake the stitch in white and tint it with `modulate_color` on a separate stylebox layer.
  2. A small `@tool` Control/StyleBox script whose `_draw()` walks the rounded rectangle and calls `draw_dashed_line` (straight edges) plus short arcs at the corners. It uses the exact offsets in D5.3: the stitch band 4.0–5.5 px in, dash 4 / gap 3, starting at x = 2 on the top edge, clockwise. This is the most faithful and recolours from tokens.

  `StyleBox` resources can't stack, so wrap the control in a `PanelContainer` (edge + fill) and draw the stitch in a child `Control` with `mouse_filter = IGNORE` and full-rect anchors.
- *Pressed state*: a `pressed` stylebox with `content_margin_top` +3 and an inner top shadow strip (a 3 px band of `--tb-shadow` along the top inside edge), and move the button down 3 px (`position.y += 3`, or `expand_margin_top = -3` / `expand_margin_bottom = 3`).
- *Focus*: the `focus` stylebox as `StyleBoxFlat` with `draw_center = false`, border 2 in the tool colour, `expand_margin_* = 4` (2 px gap + 2 px ring), radius 8 (6 + 2). For tabs, use `expand_margin = -2` to draw it inside. Godot shows `focus` for both mouse and keyboard focus. To match `:focus-visible`, give tabs/buttons `focus_mode = FOCUS_ALL` and clear focus on mouse click, or use `FOCUS_ACCESSIBILITY` (4.5+, **unverified** in 4.7).
- *Knit ground*: `TextureRect` (tiled) or a `ColorRect` with a `canvas_item` shader that draws the V pattern (GL Compatibility safe).

**Fonts.**
- `FontFile`s: Jersey 25 Regular, Inter (variable or 400/500/600), Changa SemiBold (Arabic subset), Noto Sans Arabic (400–600).
- `FontVariation` per use: e.g. `Inter_Medium` (`variation_embolden` is wrong for weight; use the variable font's `wght` axis via `variation_opentype = {"wght": 500}`, or the static Medium file), `Inter_Tabular` with `opentype_features = {"tnum": 1}`.
- Set `fallbacks`: Jersey → [Changa, Noto Sans Arabic]; Inter → [Noto Sans Arabic].
- Jersey 25 is a pixel font: turn off `antialiasing`, set `subpixel_positioning = DISABLED` and `hinting = NONE`, and keep sizes as listed.
- Theme `font_sizes` per type variation (`TBTitle32`, `TBRowName20`, `TBTab19`, `TBLabel13`…). In Godot, `line_spacing` stands in for CSS line-height 1; check visually.

**Text direction (Arabic).** Leave every Control's `layout_direction = LAYOUT_DIRECTION_LTR` (set it on the root; children inherit it). This keeps containers from mirroring when the editor's or the project's locale is RTL. Set `Label`/`LineEdit`/`Button` `text_direction = TEXT_DIRECTION_AUTO`, so each text takes the direction of its content. That's the equivalent of `unicode-bidi: plaintext`. Keep `horizontal_alignment = LEFT`. **Unverified**: whether Godot flips LEFT to right-aligned for an RTL paragraph inside an LTR layout. Test one Arabic label against an English one, and if it flips, use `structured_text_bidi_override` or force alignment in code. Godot's TextServer Advanced (the default) handles the LRI/PDI marks.

**Translations.**
- Import `strings.csv` with Godot's CSV translation importer. The header must start with `keys`, which it does: `keys,en,es,ar`. The importer creates `strings.en.translation`, `strings.es.translation` and `strings.ar.translation`.
- An editor plugin shouldn't register them in Project Settings (that would leak into the game). Load them at plugin start into a dedicated **TranslationDomain** (`TranslationServer.get_or_add_domain("pixel_stitch")`, Godot 4.4+) and set the root node's `translation_domain`, so `tr()` and `auto_translate_mode` under it resolve there.
- Pick the domain's locale from the plugin's own setting (an `EditorSettings` entry, defaulting to the editor language mapped es*→es, ar*→ar, else en). This replaces the desktop footer's language select (D3.4); keep the footer only if you want an in-tool switch.
- Placeholders: `tr(key).format({...})`. The two plural keys: split on `" | "` (D7.1). Relative time: implement the D7.3 table in GDScript with Arabic plural categories (one: 1, two: 2, few: n%100 in 3–10, many: n%100 in 11–99, other: the rest).
- Never call `TranslationServer.format_number` (D7.2).

**Layout containers.**
- Root: `VBoxContainer` [Void header `PanelContainer` 74 px (TextureRect `void.png` cover + `HBoxContainer` of tabs in a horizontal-only `ScrollContainer` + logo block); content `Control` holding the start screen and one workspace per open tab, only the active one visible].
- Start screen: a full-rect knit `TextureRect` behind a `ScrollContainer` (vertical only) → `MarginContainer` (40/16|24) → `CenterContainer`-like width cap of 760 (an `HBoxContainer` with expanding spacers, or a script clamping `custom_minimum_size.x`) → `VBoxContainer` (separation 40).
- Card: `PanelContainer` → `MarginContainer` 20|32 → `VBoxContainer`.
- Size cards: `GridContainer` (2|4 columns, h/v separation 12) of `Button`s in a shared `ButtonGroup` (toggle mode). Each holds a `VBoxContainer` with the 64 px thumbnail (`PanelContainer` + the grid icon drawn in `_draw()` from the SizePreview formula), the label and the hint, plus the "Default" badge anchored top-right 8 px.
- Project list: `VBoxContainer` (separation 8) of row `PanelContainer`s → `HBoxContainer` (separation 10) [size box, name `Label` (clip + ellipsis, `SIZE_EXPAND_FILL`), meta `Label` (ellipsis, lower stretch ratio), "Open" badge, delete button].
- Examples: `VBoxContainer` of flat `Button`s with the thumbnail as `icon` (`expand_icon`, nearest filter).
- Hold-to-confirm: a `Button` whose `_process` advances progress while `button_down` and draws the outline arc in `_draw()`. 1000 ms hold, then a 160 ms pause before it fires. A release under 300 ms plays the hint: a `Tween` on `position:x` for the nudge and on the drawn progress for the flash (both skipped when the editor's reduced-motion setting is on), and a `PopupPanel` or a `PanelContainer` in an overlay, above the button, for the bubble, closed by a 1.8 s `Timer`.
