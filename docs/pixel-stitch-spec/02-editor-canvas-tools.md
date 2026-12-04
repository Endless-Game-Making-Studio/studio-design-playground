# Pixel Stitch rebuild spec — Part B: the editor core

Canvas, tools, colours, selection, undo, input, zoom and pan.

Source: `apps/studio-new` at commit `98877bc` (branch `main`). Every rule cites `path:line`. Paths are relative to the repo root. "unverified" means the behaviour follows from the code but no test pins it, or it depends on browser behaviour the Godot port won't reproduce anyway.

Other parts cover the project file format, the layer panel, frames/animation panel, export and the start screen. This part only describes those where the editor core touches them (undo, rendering, autosave triggers).

---

## 1. Data model the core works on

| Thing | Shape | Default | Cite |
|---|---|---|---|
| Pixel grid | `string[][]`, `grid[y][x]`, row-major, square `canvasSize × canvasSize` | all `''` | `app/composables/pixelStitch/types.ts:4`, `project.ts:3-5` |
| Pixel value | `''` = transparent; `#RRGGBB` = opaque; `#RRGGBBAA` = partly transparent. Always upper case. | — | `app/composables/pixelStitch/pixel.ts:28-37` |
| Layer | `{ id: number, name: string, data: grid, opacity: 0..1 }`. Hidden **is** `opacity === 0`; there is no separate visible flag. | `opacity: 1`, name `Layer 1` | `types.ts:6-13`, `project.ts:13-19` |
| Frame | `{ id: number, layers: Layer[] }`. `layers[0]` is drawn first (bottom). | one layer | `types.ts:15-18`, `render.ts:19` |
| Canvas sizes | 16, 32, 64, 128 | 32 | `types.ts:88-90` |
| Artboard | Always 512 × 512 artboard px at 100% zoom; one board pixel = `512 / canvasSize` artboard px (16→32, 32→16, 64→8, 128→4). | — | `types.ts:95`, `app/components/PixelStitch/Canvas.vue:40-41` |
| Editor cursor | `currentFrameIndex`, `currentLayerIndex`. Every tool acts on `frames[currentFrameIndex].layers[currentLayerIndex]` ("current layer"). | 0, 0 | `app/composables/usePixelStitch.ts:119-127` |

Incoming pixels in any other format (`rgba(r,g,b,a)`, `rgb()`, lower case) are rewritten to the format above when a project loads (`pixel.ts:9-26`, `pixel.ts:46-59`, `usePixelStitch.ts:706`). `rgba(…, 0)` becomes `''` (`tests/e2e/pixel-stitch-opacity.spec.ts:150-160`).

### Editor state (per open project)

| State | Default | Saved? | Cite |
|---|---|---|---|
| `currentColor` | `#FF00FF` | no | `usePixelStitch.ts:131` |
| `brushOpacity` (whole percent 0–100) | 100 | no ("a new session starts painting solid") | `usePixelStitch.ts:132-135` |
| `currentTool` | `pencil` | no | `usePixelStitch.ts:136` |
| `brushSize` (pencil) | 1 | no | `usePixelStitch.ts:137` |
| `eraserSize` | 1 | no | `usePixelStitch.ts:138` |
| `gridVisible` | true | no | `usePixelStitch.ts:139` |
| `zoom` | 1 (100%) | no | `usePixelStitch.ts:140` |
| `onionSkin` (on/off) | false | no | `usePixelStitch.ts:191` |
| `onionSettings` | `{previous:1, next:1, strength:30}` | yes, only when not default | `usePixelStitch.ts:192`, `usePixelStitch.ts:684` |
| selection / clipboard / paste position / selection mode | null | no | `usePixelStitch.ts:194-197` |
| undo history | empty | no | `usePixelStitch.ts:203-204` |
| kept colours (10 slots) | all empty | yes, globally, not in the project | `usePixelStitch.ts:150-154` |

Tool ids: `pencil | eraser | fill | eyedropper | replace | select` (`types.ts:20`). Selection modes: `selecting | selected | pasting | null` (`types.ts:22`).

---

## 2. Tools

### 2.1 Where the tools live

The left rail, top to bottom (`app/components/PixelStitch/Toolbar.vue:9-24`, `:128-184`):

1. Drawing tools: pencil, eraser, fill, replace, select.
2. Separator, then three one-shot transforms: remove background, flip horizontal, flip vertical.
3. Separator, then the clear menu (trash icon).
4. At the very bottom, apart: the grid toggle.

The **eyedropper is not in the rail**. It is the pipette button in the colour panel, on the same row as the hue bar (`app/components/PixelStitch/ColorPicker.vue:205-219`).

The active tool's button uses `color=primary, variant=subtle`; others `neutral, outline` (`Toolbar.vue:90-91`). The grid toggle never takes the active tint; its icon shows the state (`Toolbar.vue:162-181`).

**There are no single-key tool shortcuts** (no `B`, `E`, `G`…). The only keyboard handling is listed in §11. Confirmed: the only `keydown` handlers in the editor are `Workspace.vue:367-389`, `Canvas.vue:89-101` and the panel widgets.

### 2.2 Tool table

Tooltip/label text is from `i18n/locales/en.json` under `pixelStitch.tools.*` and `pixelStitch.toolbar.*`.

| Tool | Icon file (`app/assets/icons/pixel/`) | Shortcut | Label key → EN | Tooltip key → EN | Acts on | Undo |
|---|---|---|---|---|---|---|
| Pencil | `pencil.svg` | none | `tools.pencil` → "Pencil" | `tools.pencilTooltip` → "Draw pixels one at a time" | current layer | one step per stroke, on pointer up |
| Eraser | `eraser.svg` | none | `tools.eraser` → "Eraser" | `tools.eraserTooltip` → "Remove pixels from the canvas" | current layer | one step per stroke |
| Fill | `fill.svg` | none | `tools.fill` → "Fill" | `tools.fillTooltip` → "Fill the connected area with the current colour" | current layer | one step per click |
| Replace colour | `replace.svg` | none | `tools.replace` → "Replace colour" | `tools.replaceTooltip` → "Replace every pixel of the clicked colour across the canvas" | current layer only (despite "across the canvas") | one step per click |
| Select | `select.svg` | none (Ctrl+C/X/V/Esc act on it) | `tools.select` → "Select" | `tools.selectTooltip` → "Select an area to copy (Ctrl+C) or cut (Ctrl+X), then paste (Ctrl+V)" | current layer | cut = one step; each paste = one step; selecting = none |
| Eyedropper | Lucide `pipette` (not a pixel icon) | none | `tools.eyedropper` → "Eyedropper" | `tools.eyedropperTooltip` → "Pick a colour from any pixel on the canvas" | reads all visible layers of the current frame | none (changes colour only) |
| Remove background | `scissors.svg` | none | — | `toolbar.removeBackground` → "Remove the background from the current layer" | current layer | one step |
| Flip horizontal | `flip-horizontal.svg` | none | — | `toolbar.flipHorizontal` → "Flip horizontally" | current layer | one step |
| Flip vertical | `flip-vertical.svg` | none | — | `toolbar.flipVertical` → "Flip vertically" | current layer | one step |
| Clear (menu) | `trash.svg` | none | — | `toolbar.clearOptions` → "Clear the canvas"; items "Clear current layer" (Lucide `layers`), "Clear all layers" (Lucide `trash-2`) | see §2.10 | see §2.10 |
| Grid toggle | `grid.svg` when on, `grid-off.svg` when off | none | — | `toolbar.toggleGrid` → "Toggle the grid overlay" | view only | not undoable, not saved |

Cites: `Toolbar.vue:12-29`, `Toolbar.vue:87-95`, `Toolbar.vue:130-181`, `ColorPicker.vue:207-216`.

### 2.3 Pixel icons

`app/components/PixelStitch/PixelIcon.vue`:

- Each SVG is a horizontal sprite sheet of 16×16 frames; frame count = viewBox width / 16 (`PixelIcon.vue:12-19`).
- Shown at 32×32 px (each art pixel = 2 screen px), `shape-rendering="crispEdges"` in the files (`PixelIcon.vue:32`, `Toolbar.vue:65-67`).
- Plays only on hover of the icon or its button, or keyboard focus of the button: steps through the frames, 200 ms per frame, looping; first frame otherwise. Skipped when the OS asks for reduced motion (`PixelIcon.vue:13`, `:20-26`, `:37-53`).

Frame counts (from each file's viewBox): pencil 2, eraser 4, fill 4, replace 4, select 5, scissors 2, flip-horizontal 2, flip-vertical 2, trash 2, grid 4, grid-off 4.

Rail buttons are 48×48 with the icon centred, no padding (`Toolbar.vue:67`).

### 2.4 Brush size (pencil and eraser only)

- Range 1–8, step 1, separate value per tool (`Toolbar.vue:31-50`).
- Opening the size control: clicking the tool **when it is already active** opens a popover to the right with `−`, readout `NxN` (e.g. `3x3`), `+`. Clicking an inactive tool only selects it, never opens the popover (`Toolbar.vue:52-63`, `:98-124`). `−` disabled at 1, `+` disabled at 8. Tooltips "Smaller brush" / "Bigger brush" (`toolbar.decreaseSize`, `toolbar.increaseSize`).
- Footprint: a `n × n` square whose top-left is `(x − floor(n/2), y − floor(n/2))` (`Canvas.vue:278-288`). So size 2 covers `x−1..x`, size 4 covers `x−2..x+1` (even sizes reach further up/left). Pixels outside the board are skipped.

### 2.5 Pencil

Pointer down (left button) on a board pixel starts a stroke; every pointer move adds to it; pointer up ends it (`Canvas.vue:406-492`).

- Colour written to each pixel = `blendPixel(under, currentColor, brushOpacity/100)` (§3), where `under` is that pixel **as it was when the stroke began**, not what the stroke already painted (`Canvas.vue:273-276`, `:285`, `:322`). So passing over a pixel twice in one drag mixes it once; a second, separate stroke mixes again. Pinned by `tests/e2e/pixel-stitch-opacity.spec.ts:97-131`.
- At 100% the pixel becomes exactly `currentColor` (`#RRGGBB`), replacing whatever was there (`pixel.ts:68`).
- At 0% nothing changes (`pixel.ts:73-74`), and no undo step is recorded because the grid didn't change (`usePixelStitch.ts:299`).
- Interpolation: see §4.
- Moves are only applied while the tool is pencil or eraser (`Canvas.vue:471`).

### 2.6 Eraser

Same stroke mechanics as the pencil, with `eraserSize` and every covered pixel set to `''` (`Canvas.vue:318-319`). Brush opacity does **not** apply: erasing is always total.

### 2.7 Right-button erase (any tool)

Right button down on the board erases, whatever the active tool, including select and the single-shot tools (`Canvas.vue:415-424`):

- Uses `eraserSize` (`Canvas.vue:318`).
- Drag continues erasing with interpolation; one undo step on release.
- The browser context menu is suppressed on the canvas (`Canvas.vue:631`).
- Edge case: while a paste is being positioned (`selectionMode === 'pasting'`), pointer moves on the canvas are ignored (`Canvas.vue:450`), so a right-drag erases only the pixel under the press. (unverified by tests)
- The brush-cursor square keeps the active tool's size (pencil size while the pencil is active), not the eraser's, during a right-drag (`Canvas.vue:231-233`).

### 2.8 Fill

Single click, no drag (`Canvas.vue:332-353`, `:385-399`):

- `target` = the clicked pixel's stored string on the current layer.
- `filled` = `blendPixel(target, currentColor, opacity)`. Every pixel in the region holds `target`, so all become the same `filled` value.
- If `target === filled`, nothing happens (e.g. filling a colour with itself at 100%, or any fill at 0%).
- Region: **4-connected** (right, left, down, up), **exact string match, tolerance 0** (`Canvas.vue:347-349`). `#FF0000` and `#FF0000FE` are different colours. Empty `''` is a colour like any other, so clicking an empty pixel fills the connected transparent area.
- Bounded to the board; only the current layer is read and written (other layers don't act as walls).
- One undo step (`setLayerData(data, true)`, `Canvas.vue:352`).

### 2.9 Replace colour

Single click (`Canvas.vue:355-365`):

- `target` = clicked pixel's string; `replaced = blendPixel(target, currentColor, opacity)`; no-op if equal.
- Every pixel on the current layer whose string equals `target` exactly becomes `replaced`. Not connected, no tolerance.
- Clicking an empty pixel replaces **every** empty pixel on the layer (fills all transparency). (follows from the code; unverified by tests)
- One undo step.

### 2.10 Layer transforms and clear (rail buttons)

All act on the current layer, each records one undo step, each shows a notice (`usePixelStitch.ts:433-572`).

| Action | Behaviour | Notice (EN) | Cite |
|---|---|---|---|
| Flip horizontal | each row reversed | "Flipped horizontally" | `usePixelStitch.ts:513-518` |
| Flip vertical | row order reversed | "Flipped vertically" | `usePixelStitch.ts:520-525` |
| Remove background | Counts every non-empty pixel on the four border lines (corners counted twice: once per edge), case-insensitively. The most frequent becomes the background (ties: first one reached, scanning `i = 0..size−1` and per `i` top row, bottom row, left column, right column). Clears every pixel equal to it, plus any pixel whose RGB Euclidean distance to it is ≤ 48 (alpha ignored). If the border has no painted pixel: notice "No background detected" (info), nothing changes. | "Background removed" | `usePixelStitch.ts:527-572` |
| Clear current layer | layer set to all `''`; one undo step | "Layer cleared" | `usePixelStitch.ts:433-436` |
| Clear all layers | every **other** layer in the current frame is emptied with no undo; the current layer is emptied as one undo step. Undo restores only the current layer. Intentional (inherited from the old app). | "All layers cleared" | `usePixelStitch.ts:438-451` |

### 2.11 Eyedropper

Toggle: the pipette button switches to `eyedropper`; pressing it again while active switches to **pencil** (not back to the previous tool) (`ColorPicker.vue:158-165`). Highlighted (`color=primary`, `aria-pressed`) while active.

Click on the board (`Canvas.vue:367-383`):

- Walk the current frame's layers from top (`layers[last]`) to bottom. Take the first layer with `opacity > 0` whose pixel at the point parses as a colour.
- `currentColor` = that pixel's RGB as `#RRGGBB`; `brushOpacity` = `round(alpha/255 × 100)`. So `#E7616180` picks `#E76161` at 50%; `#4697AC` picks 100% (`tests/e2e/pixel-stitch-opacity.spec.ts:133-148`).
- The layer's own opacity is ignored (a pixel on a 40% layer picks its raw value). Onion ghosts are never picked.
- If no layer has a pixel there: `#000000` at 100%.
- The tool stays on eyedropper after a pick. Dragging does nothing beyond the first pick (moves are ignored for non-pencil/eraser tools, `Canvas.vue:471`). No undo.

### 2.12 Leaving the select tool

Switching to any other tool runs `cancelSelection()`: selection, paste position, **clipboard** and mode are all cleared (`usePixelStitch.ts:664-668`, `:600-605`).

---

## 3. Brush opacity and the pixel blend

UI (`ColorPicker.vue:221-237`): label "Opacity" (`opacity.label`), slider 0–100 step 1 (accessible name "Brush opacity", tooltip `opacity.tooltip`: "How see-through the pencil and fill paint. Below 100% the colour mixes with the pixel under it"), readout `N%` at the right. Default 100, not saved.

Applies to: pencil, fill, replace, and the pencil's cursor preview. Not to: eraser, right-button erase, paste (paste copies stored strings), the kept/palette colours (they stay solid hex) (`usePixelStitch.ts:132-135`, `Canvas.vue:24-32`).

The current-colour swatch shows the colour at the brush opacity over a checkerboard (13 px squares, `#e2e8f0` / `#f8fafc`) when opacity < 100 (`app/components/Threadbare/Swatch.vue:25-35`, `ColorPicker.vue:174-184`).

### `blendPixel(under, color, opacity)` — `pixel.ts:61-81`

Source-over, in 0–255 integer channels, result in grid format:

```
if opacity >= 1: return color                  // exact #RRGGBB
a  = round(opacity*255) / 255                  // quantised to what can be stored
if a == 0: return under
below = parse(under) or none;  ba = below ? below.a/255 : 0
outA = a + ba*(1-a)
ch   = (src.ch*a + below.ch*ba*(1-a)) / outA   // for r, g, b
return format(round(ch), round(outA*255))      // '' if alpha 0, #RRGGBB if 255, else #RRGGBBAA
```

Rounding: JavaScript `Math.round` (half up), clamped 0–255 (`pixel.ts:6`). Use `floor(x + 0.5)` in GDScript, not `round()` (which rounds half away from zero, same for positives but be explicit).

Pinned values (`tests/e2e/pixel-stitch-opacity.spec.ts:93-125`): `#E76161` at 50% over empty → `#E7616180`; over `#4697AC` → `#977C86`; 50% over `#E7616180` → `#E76161C0`.

---

## 4. Stroke interpolation

`Canvas.vue:290-330`.

- First sample of a stroke (`lastPoint == null`): stamp the brush once at that point.
- Every later sample: Bresenham line from `lastPoint` to the new point, stamping the full brush at every step including both ends. Standard integer Bresenham with `err = dx − dy`, `e2 = 2·err`, step x if `e2 > −dy`, step y if `e2 < dx`.
- Each sample works on a fresh copy of the layer and replaces `layer.data` (grids are never edited in place), so the stroke's starting grid stays intact for blending and undo (`Canvas.vue:320-328`).
- A sample outside the board is dropped (`toGrid` returns null, `Canvas.vue:452-453`), and `lastPoint` stays where it was. If the pointer comes back onto the board while still pressed, the line is drawn from the last in-board point to the re-entry point. (follows from code + pointer capture on the canvas, `Canvas.vue:413`; unverified by tests)
- `pointerleave` ends the stroke (`Canvas.vue:494-501`) except during paste positioning. With pointer capture the leave normally only arrives at release. (browser-specific; unverified)

### Screen → board pixel (`Canvas.vue:214-222`)

`x = floor((clientX − rect.left) × (512 / rect.width) / pixelSize)`, same for y; null when outside `0..size−1`. In Godot terms: `floor(local_pos / (pixel_size × zoom))`.

---

## 5. Selection, copy, cut, paste

There is no "move selection" gesture. Moving pixels = cut, then paste where wanted.

States: `null` → `selecting` → `selected` → `pasting` (`types.ts:22`).

| Step | What happens | Cite |
|---|---|---|
| Press (left) with select tool, not pasting | `selection = null`, mode `selecting`, remember start pixel. | `Canvas.vue:426-435` |
| Move while pressed | Selection = inclusive rectangle between start and current pixel: `x = min`, `y = min`, `w = |dx|+1`, `h = |dy|+1`. Moves outside the board are ignored (rectangle stays at last in-board point). | `Canvas.vue:455-463` |
| Release | If a rectangle exists → mode `selected`, notice "Selection made — press Ctrl+C to copy". If the press had no move on the board, no rectangle exists and mode stays `selecting` (a plain click selects nothing). | `Canvas.vue:478-485`, `usePixelStitch.ts:670-672` |
| Ctrl/Cmd+C (only when `selected`) | Copies the rectangle from the **current layer** into the clipboard (stored strings, `''` included). Mode `pasting`; paste position = rectangle's top-left. Notice "Copied. Move the pointer and click to paste". Not undoable. | `Workspace.vue:380-383`, `usePixelStitch.ts:607-633` |
| Ctrl/Cmd+X (only when `selected`) | Same as copy, and the rectangle on the current layer is set to `''` as one undo step. Notice "Cut. Move the pointer and click to paste". | same |
| Pointer move anywhere on the page while `pasting` | Paste position follows the pointer, stamp centred: `pos = cursorPixel − (floor(w/2), floor(h/2))`. Tracked on the whole document, so it keeps following past the board edge; not clamped. | `Canvas.vue:503-515`, `:537-543` |
| Left press on the board while `pasting` | Commit: every non-empty clipboard pixel is written (replaces, not blended) at `pos + (x,y)`, skipping out-of-board targets. Empty clipboard pixels leave the layer untouched. One undo step. `selection = null`, but mode **stays `pasting`** and the clipboard is kept, so each further click stamps again. A press outside the board does nothing. | `Canvas.vue:427-430`, `usePixelStitch.ts:642-662` |
| Ctrl/Cmd+V (only with a clipboard and the select tool) | Mode `pasting`, paste position (0,0) until the pointer moves, notice "Move the pointer into position and click to paste". Since copy already enters pasting and Esc/tool switch empty the clipboard, in practice this only re-arms pasting after a commit. | `Workspace.vue:384-387`, `usePixelStitch.ts:635-640` |
| Esc (any time, active tab) | `cancelSelection()`: selection, paste position, clipboard, mode all cleared. Always shows the info notice "Selection cancelled", even with nothing selected. | `Workspace.vue:377-379` |
| Switching tool | Same clear as Esc, no notice. | `usePixelStitch.ts:666-668` |

When Ctrl+C/X/V don't apply they return without `preventDefault`, so the platform's own copy/paste proceeds (`Workspace.vue:381`, `:385`).

### Selection hint banner

While the select tool is active a soft secondary-colour banner (Lucide `box-select` icon) floats at the top of the canvas area, max width 512 px, not clickable (`Canvas.vue:587-595`, `:651-658`). Text by mode (`pixelStitch.canvas.*`):

- `null` → "Drag to select an area, then press Ctrl+C to copy and Ctrl+V to paste."
- `selecting` → "Drag to select an area."
- `selected` → "Press Ctrl+C to copy or Ctrl+X to cut, then Ctrl+V to paste."
- `pasting` → "Move the pointer to position it, click to paste, or press Esc to cancel."

---

## 6. Undo / redo

`usePixelStitch.ts:199-306`, `types.ts:104-106`.

### Limits and stack

- **10 entries total**, of any kind (drawing, layer, frame). Recording an 11th drops the oldest (`MAX_HISTORY_STEPS = 10`, `usePixelStitch.ts:212-217`). Pinned: 11 one-pixel strokes, 10 undos → the first pixel stays and Undo is disabled (`tests/e2e/pixel-stitch-undo.spec.ts:304-321`).
- Recording after an undo discards the redo branch (`usePixelStitch.ts:213`).
- History is per open project, in memory only. It is reset by: changing canvas size, loading/opening a project, importing a sprite sheet (`usePixelStitch.ts:584`, `:715`, `Workspace.vue:276`).

### What is one step

| Kind | Recorded by | Entry holds |
|---|---|---|
| Pixels | Any `setLayerData(…, commit=true)` or the end of a stroke (`commitCurrentLayer`). The "before" grid is captured the first time a gesture writes to that layer. No step if the grid ends identical. | layer object, before grid, after grid |
| Layers | add layer, delete layer, reorder by arrow keys, one whole drag-reorder (recorded at drag end; pauses mid-drag don't split it) | frame object, layer array before/after |
| Frames | add, delete, duplicate, move | frame array before/after |

Pixel steps come from: pencil stroke, eraser stroke, right-drag erase, fill, replace, cut, each paste, flip H/V, remove background, clear layer, clear all (current layer only), image import onto the board (`Workspace.vue:178`).

**Not undoable** (no entry): layer opacity, hide/show, rename (`usePixelStitch.ts:349-368`; pinned `tests/e2e/pixel-stitch-undo.spec.ts:224-236`), frame selection, colour, brush opacity/size, tool, grid, zoom, onion settings, fps, kept colours, selection and copy.

Each entry also stores the frame/layer cursor before and after (by object identity, not index). Undo restores `cursorBefore`, redo `cursorAfter`. If the frame no longer exists the cursor isn't moved; if the layer isn't found, layer index becomes 0 (`usePixelStitch.ts:242-254`). Objects are kept by reference, so a layer renamed after being added comes back with its new name on redo.

### Feedback

- Undo/redo of a pixel step: no notice (the board shows it).
- Undo/redo of a layer/frame step: success notice "Undo: {action}" / "Redo: {action}", action from `pixelStitch.history.*`: add layer, delete layer, move layer, add frame, delete frame, duplicate frame, move frame (`usePixelStitch.ts:255-259`; pinned `tests/e2e/pixel-stitch-undo.spec.ts:335-353`).
- Undo and Redo buttons (top bar, left: Lucide `undo-2` / `redo-2`, labels "Undo"/"Redo") are disabled when there is nothing to undo/redo (`Workspace.vue:401-424`).

### Notices in general

One line under the canvas, replacing itself; success/info stay 2600 ms, errors 5000 ms (`usePixelStitch.ts:89-109`). It's an `aria-live="polite"` region (`NoticeBar.vue:29`).

---

## 7. Colour model

### 7.1 Current colour and the hex field

- `currentColor` is always `#RRGGBB` upper case (`color.ts:114-121`, `color.ts:53-55`).
- Hex field (`ColorPicker.vue:18-38`, `:186-200`): max 7 characters, tooltip "Type a hex colour code", accessible name "Colour code". Accepts 6 hex digits with or without `#`, any case, surrounding spaces trimmed. Every keystroke that forms a whole code sets the colour immediately (`#46` does nothing; `4697ac` → `#4697AC`). While the text isn't a whole code the field shows an error border and `aria-invalid`, and the colour stays at the last valid one. Enter or leaving the field rewrites the text to the current colour's code. Pinned: `tests/e2e/pixel-stitch-colours.spec.ts:55-87`.
- No 3-digit or 8-digit codes.

### 7.2 Saturation/value square and hue bar

`app/components/PixelStitch/ColorField.vue`, maths in `color.ts:15-85`.

- Square: 132 px tall, full panel width, background = pure hue (`hsv(h,1,1)`), white→transparent left-to-right overlay, black→transparent bottom-to-top overlay. Pointer x → saturation (0 left, 1 right), y → value (1 top, 0 bottom), clamped 0–1. Drag captures the pointer; the colour updates on every move. The marker is a 14 px ring filled with the current colour (`ColorField.vue:77-96`).
- Keyboard on the square: all four arrows change **saturation only** by 0.02 (Right/Up +, Left/Down −). Value has no keyboard control (`ColorField.vue:63-72`, `:88`). Odd but current behaviour.
- Hue bar: horizontal, 8 px tall, under the square, sharing its row with the eyedropper (left). Gradient stops `#ff0000 0, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%`. x → h in 0–1. Arrows ±1/36 (10°). Reports 0–360 to assistive tech (`ColorField.vue:101-125`).
- Every change commits `hsvToHex(h,s,v)` to `currentColor` (RGB channels `Math.round(x × 255)`).
- Hue memory: at s = 0 or v = 0 the hex has no hue, so when the colour changes from outside to such a colour, the local hue is kept instead of snapping to red. A colour change that maps to the same hex as the local HSV is ignored, so dragging doesn't jitter (`ColorField.vue:18-27`).
- Conversions: standard RGB↔HSV (`color.ts:15-51`).

### 7.3 Palette "Loom Colourways"

Fixed, not editable (`color.ts:87-94`). 10 colours, each shown as a column of 4 tones (`color.ts:99-112`):

- Highlight = each channel `c + (255 − c) × 0.6`
- Colour = as is
- Shade 1 = `c × 0.7`
- Shade 2 = `c × 0.45`

(rounded half-up, upper-case hex)

| # | Highlight | Colour | Shade 1 | Shade 2 |
|---|---|---|---|---|
| 1 | #B5D5DE | **#4697AC** | #316A78 | #20444D |
| 2 | #B4E1C2 | **#43B566** | #2F7F47 | #1E512E |
| 3 | #CEC5E6 | **#846EC1** | #5C4D87 | #3B3257 |
| 4 | #F5C0C0 | **#E76161** | #A24444 | #682C2C |
| 5 | #F5EEB9 | **#E5D550** | #A09538 | #676024 |
| 6 | #B6BCCE | **#485884** | #323E5C | #20283B |
| 7 | #B2CCC7 | **#3F7F73** | #2C5951 | #1C3934 |
| 8 | #B9BBCD | **#4F5483** | #373B5C | #24263B |
| 9 | #D3B3BD | **#924159** | #662E3E | #421D28 |
| 10 | #DBD0BE | **#A5895D** | #736041 | #4A3E2A |

Column 1 is pinned by `tests/e2e/pixel-stitch-colours.spec.ts:89-102`; the rest computed with the same formula.

Layout (`app/components/Threadbare/Palette.vue`): a grid, 10 columns of 26 px spread across the width, rows = tones. The Colour row is 20 px tall, the others 14 px. Each column has a 1.5 px ink border, rounded top/bottom, a 3 px drop shadow under the bottom. Cell click sets `currentColor` (opacity unchanged). The cell equal to the current colour gets an inset ring (2 px panel colour then 2 px ink). Accessible name `"#HEX, Tone"` (tone names Highlight / Colour / Shade 1 / Shade 2).

Keyboard: one Tab stop (the selected cell, else the last one the arrows reached, else top-left). Arrows move one cell, clamped at edges; Home/End go to first/last column of the row; Ctrl+Home/Ctrl+End go to top-left/bottom-right; Enter/Space pick (`Palette.vue:51-79`; pinned `tests/e2e/pixel-stitch-colours.spec.ts:104-132`).

### 7.4 Kept colours

- **10 slots** (`color.ts:96-97`), one set for the artist across all projects, never in a project file (`usePixelStitch.ts:150-153`; pinned `tests/e2e/pixel-stitch-colours.spec.ts:251-267`).
- Persisted under storage key `pixel-stitch-kept-colors` as a 10-entry array of `"#RRGGBB"` or `null`; written immediately on every change (no debounce). On load, anything that isn't a 6-digit hex reads as empty (`app/composables/pixelStitch/persistence.ts:14`, `:152-167`, `usePixelStitch.ts:776-778`). The old key `pixel-stitch-palette` is deleted on startup and never read (`persistence.ts:15-17`, `:56`).
- There is no "remove"; keeping onto a filled slot replaces it. Each keep shows notice "Colour kept" (`usePixelStitch.ts:590-596`).

Interactions (`ColorPicker.vue:40-144`, `Swatch.vue`; pinned `tests/e2e/pixel-stitch-colours.spec.ts:134-249`):

| Input | Empty slot | Filled slot |
|---|---|---|
| Click / tap | keep current colour | pick its colour (opacity unchanged) |
| Shift+click | keep | keep (replace) |
| Long press 500 ms (touch/pen only, not mouse) | keep | keep (replace); the click that follows the release is swallowed |
| Drag the current-colour swatch onto it | keep | keep (replace) |
| Shift+Enter (focused) | keep | keep |
| Enter / Space (focused) | same as click | same as click |
| Left/Right, Home/End | move focus (clamped, no wrap) | same |

Slots are 26 px squares, 3 px radius. Empty: 1.5 px dashed muted border. Filled: 1.5 px ink border + 3 px drop shadow. Slot holding the current colour: ring outside (2 px panel gap + 2 px ink). Drop target: 2 px dashed highlight border (`Swatch.vue:37-46`). Tooltips: filled "`{color}`: click to pick it. Shift+click, a long press or a drop keeps the current colour here"; empty "Click to keep the current colour here, or drop a colour on it".

The current-colour swatch (header, left of the hex field) is the drag source; tooltip "Drag onto a square to keep this colour" (`ColorPicker.vue:173-185`).

---

## 8. Canvas rendering

`Canvas.vue:135-207`, `app/composables/pixelStitch/render.ts`.

The board is one 512 × 512 canvas drawn in artboard pixels and scaled on screen by the zoom with nearest-neighbour sampling (`Canvas.vue:610-632`). Paint order, every repaint, after clearing:

1. **Checkerboard** over the whole board: squares of `2 × pixelSize` (2 board pixels per square), `#f8fafc` where row and column parity match, `#e2e8f0` otherwise, starting `#f8fafc` at the top-left (`render.ts:34-46`, `Canvas.vue:144`).
2. **Onion ghosts**, if onion skin is on: previous frames (farthest first), then next frames (farthest first) (§9).
3. **Current frame's layers**, `layers[0]` first. A layer with `opacity === 0` is skipped. Each non-empty pixel is a `pixelSize` square filled with its stored colour (including its own alpha) at alpha `layer.opacity` (`render.ts:7-32`). Net alpha = pixel alpha × layer opacity, source-over.
4. **Grid**, if visible: lines at every board-pixel boundary including both outer edges (`i = 0..size`), colour `rgba(15, 23, 42, 0.18)`, width 0.5 artboard px (so 0.5 × zoom screen px) (`Canvas.vue:155-168`).
5. **Paste preview**, if pasting: clipboard pixels at alpha 0.8 (in-board only), then a dashed marquee around the full stamp rectangle (`Canvas.vue:170-187`).
6. **Selection**, if `selecting` or `selected`: when `selected`, a fill `rgba(107, 138, 253, 0.16)`; then the dashed marquee (`Canvas.vue:189-197`).

Marquee: stroke width 3, dash 8 on / 4 off, in artboard px (so it scales with zoom); `#3b5bdb` for selection, `#16a34a` for the paste stamp (`Canvas.vue:200-207`).

Repaint triggers: any change to frames/pixels, current frame, grid, onion on/off and settings, selection, selection mode, paste position, canvas size (`Canvas.vue:519-535`). Not on zoom (zoom is a screen transform). Also repainted when the window regains focus or becomes visible (`Canvas.vue:545-550`).

### Brush cursor (pencil and eraser only)

`Canvas.vue:224-263`, `:633-647`.

- Over the board the system cursor is hidden and a square overlay shows the brush footprint, snapped to the board grid (same `floor(n/2)` origin as the stamp).
- Pencil: filled with `blendPixel('', currentColor, opacity)` (the exact result on an empty pixel). Eraser: hollow.
- Outline: 1 px white outside plus 1 px `#18181b` inside.
- Touch: only shown while a finger is down.
- Other tools: crosshair cursor, no overlay. While Space is held: grab cursor; while panning: grabbing (`Canvas.vue:602`).

### Layout around the board

The scroll area has 28 px padding and centres the board (`Canvas.vue:602`). Below the canvas is the notice line. The board's frame ("patch stitch") is on the outer box at screen size (`Canvas.vue:608-610`). Styling of the stitch/knit ground belongs to the visual part of the spec.

---

## 9. Onion skin

`Canvas.vue:17-22`, `:125-133`, `:146-150`; `app/composables/pixelStitch/onionSettings.ts`; pinned `tests/e2e/pixel-stitch-onion.spec.ts`.

- Off by default, toggle not saved. Controls (Previous, Next, Strength) only show while it's on (switch "Onion skinning" in the animation panel, `AnimationPanel.vue:128-134`).
- Settings: `previous` 0–5, `next` 0–5, `strength` 10–80 (%), defaults 1 / 1 / 30. Saved in the project only when different from the defaults; invalid saved values fall back field by field (`onionSettings.ts:3-26`).
- Tints: previous frames `#6556f0`, next frames `#00bba7`. Every non-empty pixel of a ghost is drawn as a solid square of the tint (its own colour **and its own alpha** are ignored).
- Opacity of the ghost `step` frames away (step = 1 nearest … count): `strength/100 × (count − step + 1) / count` (`onionSettings.ts:34-41`). Examples: count 3 at 50% → 50%, 33%, 17%; count 2 at 50% → 50%, 25%.
- Each ghost layer is drawn at `layer.opacity × ghostOpacity`; hidden layers are skipped. Several layers in one ghost frame stack, so overlapping pixels get darker. (follows from `render.ts:19-31`)
- No wrap-around: frames before 0 or after the last don't exist and are skipped.
- Drawn under the current frame and over the checkerboard. The frame strip rings ghosted tiles with the same two colours (`tests/e2e/pixel-stitch-onion.spec.ts:133-136`).

---

## 10. Zoom and pan

### Zoom values

- Range 0.1 – 8 (10%–800%), clamped everywhere (`types.ts:97-98`, `usePixelStitch.ts:147-149`).
- Default 1 (100% = board 512 px on screen). Fit is **not** applied automatically (`usePixelStitch.ts:140`).
- Fit-to-window value = `clamp((min(areaWidth, areaHeight) − 32) / 512)`, re-measured when the area or window resizes; it's only used by the menu entry (`Canvas.vue:45-52`, `:554-561`).
- Not saved; each open project keeps its own zoom while open.

### Top-bar zoom control (centre of the top bar)

`Workspace.vue:47-75`, `:426-465`.

- `−` button (tooltip "Zoom out"), middle button showing `round(zoom × 100)%` with a chevron (accessible name "Zoom presets"), `+` button ("Zoom in"). `−` disabled at ≤ 0.1, `+` at ≥ 8.
- Presets: 50%, 100%, 200%, 400%, 800%.
- `+` goes to the smallest preset greater than `zoom + 0.001`, or 8 if none; `−` to the largest preset smaller than `zoom − 0.001`, or 0.1 if none. So from 800% `−` goes to 400%; from 50% `−` goes to 10%; from 10% `+` goes to 50%.
- Menu: "Fit to window" (Lucide `maximize`, ticked when `|zoom − fit| < 0.001`), then the five presets, ticked only on an exact match.
- Button zoom is not anchored to anything specific: the board keeps its top-left scroll position (browser default). (unverified)

### Wheel zoom (pointer-anchored)

`Canvas.vue:56-78`.

- Any wheel over the canvas area zooms; the wheel never scrolls the area. No modifier needed. `deltaX` is ignored.
- `zoom' = clamp(zoom × exp(−deltaY × 0.0015))`. Wheel up (negative deltaY) zooms in. A typical mouse notch of deltaY 100 multiplies by ≈ 0.861 / 1.162. `deltaMode` (lines vs pixels) is not considered. (Firefox line-mode wheels will zoom in much smaller steps; unverified.)
- Anchor: the board point under the pointer stays under the pointer. Implementation: record `(u, v)` = pointer position as a fraction of the board's on-screen rect, apply the zoom, wait for layout, then scroll the area by `(newRect.left + u × newRect.width − pointerX, newRect.top + v × newRect.height − pointerY)`. When the board is smaller than the area it's centred, so the anchor only holds once the board overflows.
- Trackpad pinch: browsers deliver it as wheel events with `ctrlKey`, which this handler treats like any wheel (the handler doesn't check `ctrlKey`). (unverified by tests)
- Touch-screen pinch: **not implemented**. There are no multi-touch handlers; the canvas has `touch-action: none`. (verified by absence: no `touches`/gesture handling in `app/components/PixelStitch/`)

### Pan

`Canvas.vue:80-121`, `:569-574`, `:602`; pinned `tests/e2e/pixel-stitch-pan.spec.ts`.

- **Space + drag**: Space down (by physical key `Space`, ignoring auto-repeat, ignored when focus is in an input, textarea or contenteditable) sets "space held" and prevents the default. Any button pressed on the canvas area then pans instead of drawing. Space up or the window losing focus ends it.
- **Middle-button drag**: always pans, anywhere in the canvas area, never paints. The browser's middle-click autoscroll is suppressed (`@mousedown.middle.prevent`). The left button paints normally afterwards (`tests/e2e/pixel-stitch-pan.spec.ts:58-72`).
- Pan maths: `scroll = scrollAtPress − (pointer − pointerAtPress)` (content follows the hand). Pointer is captured by the area during the pan.
- **Scrollbars**: the area is a normal scroll container (`overflow: auto`) with native scrollbars whenever the zoomed board plus 28 px padding overflows.
- Kept-colour squares and palette cells stop Space from reaching the window, so Space presses them instead of starting a pan (`ColorPicker.vue:125-127`, `Palette.vue:61-63`).

---

## 11. Keyboard shortcuts (all of them)

Editor-level shortcuts are on the window and only answer in the project tab in front (`Workspace.vue:361-392`). They don't check where focus is (except Space). "Ctrl" means Ctrl or Cmd.

| Keys | Condition | Action | Cite |
|---|---|---|---|
| Ctrl+Z | Shift not held | Undo | `Workspace.vue:371-373` |
| Ctrl+Y | — | Redo | `Workspace.vue:374-376` |
| Ctrl+Shift+Z | — | Redo (see caveat) | `Workspace.vue:374`; pinned `tests/e2e/pixel-stitch-undo.spec.ts:315` |
| Esc | — | Cancel selection/paste and clear clipboard; always shows "Selection cancelled" | `Workspace.vue:377-379` |
| Ctrl+C | mode `selected` | Copy selection, enter paste mode | `Workspace.vue:380-383` |
| Ctrl+X | mode `selected` | Cut selection (undo step), enter paste mode | same |
| Ctrl+V | clipboard exists and select tool active | Re-enter paste mode at (0,0) | `Workspace.vue:384-387` |
| Space (hold) | focus not in a text field | Pan mode while held (drag with any button) | `Canvas.vue:89-101` |
| Arrows | SV square focused | saturation ±0.02 | `ColorField.vue:63-72`, `:88` |
| Arrows | hue bar focused | hue ±10° | `ColorField.vue:118` |
| Arrows, Home, End, Ctrl+Home, Ctrl+End, Enter/Space | palette focused | move / pick | `Palette.vue:60-79` |
| Left, Right, Home, End, Enter/Space, Shift+Enter | kept squares focused | move / pick-or-keep / keep | `ColorPicker.vue:124-144` |
| Enter | hex field | reset text to current colour | `ColorPicker.vue:198` |

Caveats (unverified, worth checking when porting):

- The code compares `event.key` to lower-case `'z'`, `'y'`, `'c'`, `'x'`, `'v'`. On a real keyboard Ctrl+Shift+Z usually reports `'Z'`, so the Ctrl+Shift+Z redo may only work in the test harness; Caps Lock would also break Ctrl+Z. Recommend matching the key code, case-insensitively, in Godot.
- Because the handler ignores focus, Ctrl+Z inside the layer-rename field undoes the drawing (and blocks the field's own text undo), and Esc while renaming also cancels the selection.
- No shortcuts exist for tools, brush size, zoom, grid, flip or onion skin.

---

## 12. Autosave hooks the core triggers

`usePixelStitch.ts:739-792`.

- Watches (deep) frames, canvas size, fps, current frame index, export settings, onion settings. Any change restarts a **1000 ms** debounce, then the whole project is written.
- So every pointer move of a stroke restarts the timer; the save lands 1 s after the last change.
- Restoring a project on open doesn't count as an edit (pending save cancelled after load, `usePixelStitch.ts:731-737`).
- A pending save is flushed immediately when the tab closes or the app quits.
- Kept colours are written on every change, separately.
- Not saved: tool, colour, brush opacity and sizes, grid, zoom, onion on/off, selection, clipboard, history.

---

## 13. Other layer/frame operations (for undo parity)

Only the parts the core's undo depends on; UI is in the layers/animation part.

| Op | Effect on cursor | Undo label | Notice | Cite |
|---|---|---|---|---|
| Add layer | pushed on top (end of array), becomes current; name `Layer N` with N = 1 + max(existing "Layer N" numbers, layer count); id = max id + 1 | add layer | "Layer added" | `usePixelStitch.ts:310-328` |
| Delete layer | refused on the last one (error "You can't delete the last layer"); current index clamped | delete layer | "Layer deleted" | `:330-342` |
| Reorder layer (arrows) | moved layer becomes current | move layer | none | `:370-380` |
| Drag reorder | current follows the held layer; one step recorded at drag end | move layer | none | `:382-431` |
| Hide/show | `opacity` ↔ 0; restores the pre-hide value from this session, else 1 | not undoable | none | `:344-358` |
| Add frame | appended, becomes current, layer 0; id `Date.now()` | add frame | "Frame added" | `:455-462` |
| Delete frame | refused on the last one (error "You can't delete the last frame"); index clamped, layer 0 | delete frame | "Frame deleted" | `:464-475` |
| Duplicate frame | deep copy inserted after, becomes current; frame id `Date.now()`, layer ids `Date.now() + i` | duplicate frame | "Frame duplicated" | `:477-492` |
| Move frame | current index follows the frame being edited | move frame | none | `:494-504` |
| Select frame | layer index resets to 0 | not undoable | none | `:506-509` |
| Change canvas size | every layer of every frame emptied, history cleared | — | key `toast.canvasSizeChanged` with `{size}` = `N×N`; **the key is missing from `i18n/locales/en.json`**, so the shown text is unverified (likely the raw key). No UI calling `setCanvasSize` was found in this part's scope. | `:574-586` |

---

## Godot mapping notes

Target: Godot 4.7 editor plugin, GL Compatibility renderer.

**Pixel storage.** Keep one `Image` per layer (`Image.create_empty(size, size, false, Image.FORMAT_RGBA8)`), and convert to/from the `#RRGGBB` / `#RRGGBBAA` / `''` strings only at load/save, so files stay compatible. Equality rules (fill, replace, remove background ties) compare the stored string, which is equivalent to comparing the full RGBA8 value, with one catch: all fully transparent pixels are the same `''` regardless of RGB, so normalise alpha 0 to `Color(0,0,0,0)` on every write. Use `Image.get_pixel`/`set_pixel` (or `get_data()` on a `PackedByteArray` for fill speed); do the blend in integer 0–255 maths with half-up rounding, not on `Color` floats, or results drift from §3.

**Board drawing.** A `Control` (inside a `ScrollContainer`) whose `_draw()` paints the six layers of §8. Either draw rects per pixel (fine up to 128²) or composite each frame into an `ImageTexture` and `draw_texture_rect` with `texture_filter = TEXTURE_FILTER_NEAREST`. Onion ghosts need a tinted, alpha-scaled pass: `draw_texture_rect(tex, rect, false, Color(tint, alpha))` only multiplies, so build a separate mask texture (white where non-empty, alpha 255) per ghost frame and modulate it with the tint, or draw rects. Grid: `draw_line` at 0.5 × zoom px will vanish below 1 px at low zoom; the web version has the same sub-pixel hairline, so draw with width −1 (thin) and the 0.18 alpha. Dashed marquee: `draw_dashed_line` (8/4, width 3 × zoom).

**Zoom/pan.** Board `custom_minimum_size = Vector2(512, 512) * zoom` inside a `ScrollContainer` (plus 28 px margin, centred when smaller) gives the scrollbars for free. Wheel: handle `InputEventMouseButton` `MOUSE_BUTTON_WHEEL_UP/DOWN` (use `factor` for smooth wheels/trackpads) and `InputEventMagnifyGesture` for trackpad pinch; map to `exp(−deltaY × 0.0015)` with deltaY ≈ ±100 × factor per notch (unverified equivalence). Anchor: `new_scroll = (scroll + mouse_local) × (z'/z) − mouse_local`, computed after the minimum size changes (await one frame or set scroll in `call_deferred`). Call `accept_event()` so the `ScrollContainer` doesn't also scroll. Middle drag: `InputEventMouseButton.button_index == MOUSE_BUTTON_MIDDLE`, then `InputEventMouseMotion.relative` subtracted from `scroll_horizontal/vertical`. Space: check `Input.is_key_pressed(KEY_SPACE)` only while the board has focus/hover, otherwise Space in other editor docks breaks. Touch pinch is not in the web app, don't add it.

**Pointer.** Left = `MOUSE_BUTTON_LEFT`, right-erase = `MOUSE_BUTTON_RIGHT` (Godot shows no context menu on a `Control` by default). Track `lastPoint` and run the same Bresenham. Godot delivers motion while a button is held even outside the control (implicit capture), matching the web capture behaviour. Paste-follow tracking outside the board: use `_input` / `get_global_mouse_position()` while pasting. Hide the OS cursor over the board for pencil/eraser (`mouse_default_cursor_shape` can't hide it; use `Input.set_mouse_mode` carefully in the editor, or draw the square and set `CURSOR_CROSS` as a compromise; decide with design).

**Undo.** Two options. (a) Reproduce the app's own 10-entry stack exactly (per project, object-identity cursors, notices), which is what this spec describes. (b) Use `EditorUndoRedoManager` (`get_undo_redo()` in the `EditorPlugin`), which gives editor-wide Ctrl+Z but has no 10-step cap, mixes with scene history, and keeps history per scene/object, not per Pixel Stitch project. For exact parity choose (a) and stop the editor from also handling the keys (`accept_event()` in `_gui_input`/`_shortcut_input` while the plugin's main screen has focus). Store pixel steps as `Image` copies (`image.duplicate()`), 10 × layers is small.

**Shortcut conflicts with the Godot editor.** Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z are the editor's undo/redo; Ctrl+C / X / V are copy/cut/paste in docks and the scene tree; Esc closes popups; Space has no global binding but is "accept" on focused buttons. Accept both Ctrl+Y and Ctrl+Shift+Z for redo, as the web app intends (which of them the Godot editor binds by default per platform is unverified; check Editor Settings → Shortcuts). Only consume these when the Pixel Stitch main screen (or its board) has focus, otherwise the user loses editor undo. On macOS map "meta" to Cmd (`event.is_command_or_control_pressed()`). Consider registering them as `Shortcut` resources via `EditorSettings` (`ED_SHORTCUT`-style, `EditorInterface.get_editor_settings()`) so users can rebind.

**Colour UI.** Godot's `ColorPicker` doesn't match (vertical hue, extra modes). Build the SV square and horizontal hue bar as custom `Control`s with `_draw` (gradients via `GradientTexture2D` or a small shader; shaders are fine in Compatibility). Hex field: `LineEdit` with `max_length = 7`, validate on `text_changed`, reset on `text_submitted` / `focus_exited`. Keep the hue in a local variable to reproduce the s=0/v=0 hue memory.

**Kept colours storage.** Use `EditorSettings` (`set_project_metadata` is per Godot project; kept colours are per artist, so `EditorInterface.get_editor_settings().set_setting("pixel_stitch/kept_colors", …)` or a file under `EditorPaths.get_config_dir()`). Write immediately on change.

**Autosave.** A `Timer` (one_shot, 1.0 s) restarted on each change; flush in `_exit_tree` / `_save_external_data` / on `EditorPlugin._apply_changes`.

**Pixel icons.** Import each SVG at 2× scale (or rasterise at import) with nearest filtering; play frames with an `AtlasTexture` region stepped every 0.2 s on `mouse_entered`/`focus_entered`; stop and show frame 0 on exit. Honour reduced motion via an editor setting (Godot has no OS reduced-motion query; unverified).
