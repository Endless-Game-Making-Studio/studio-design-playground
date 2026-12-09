# Pixel Stitch rebuild spec, Part C: workspace, layers, frames/animation, import and export

Source: `apps/studio-new`, branch `main`, commit `98877bc`. This part describes behaviour as it ships today. Where a rule is pinned by a test, the test is cited too. Text in quotes is the English UI string; the key in brackets is its key under `pixelStitch.` in `i18n/locales/en.json` (all languages use the same keys).

Path abbreviations used in citations:

| Short | Path |
|---|---|
| `WS` | `app/components/PixelStitch/Workspace.vue` |
| `ED` | `app/composables/usePixelStitch.ts` (editor state and operations) |
| `LP` / `LR` | `app/components/PixelStitch/LayerPanel.vue` / `LayerRow.vue` |
| `AP` / `APV` / `FS` / `FT` | `AnimationPanel.vue` / `AnimationPreview.vue` / `FrameStrip.vue` / `app/components/Threadbare/FrameTile.vue` |
| `EW` / `EP` / `SEW` / `SSM` / `ISW` / `NB` | `ExportWindow.vue` / `ExportPreview.vue` / `SheetExportWindow.vue` / `SpriteSheetModal.vue` / `ImportSizeWindow.vue` / `NoticeBar.vue` |
| `SS` / `GIF` / `IS` / `ES` / `RN` / `ON` / `TY` | `app/composables/pixelStitch/{spriteSheet,gifExport,importSize,exportSettings,render,onionSettings,types}.ts` |
| `PE` / `PR` / `HO` / `BH` / `DH` / `FT2` | `app/composables/pixelStitch/{persistence,project,host,browserHost,desktopHost,fileTypes}.ts` |
| `PJ` / `TP` | `app/composables/usePixelStitchProjects.ts` / `app/composables/useToolProjects.ts` |
| `HC` | `app/components/HoldToConfirm.vue` |
| `CV` | `app/components/PixelStitch/Canvas.vue` |
| `T:export` etc. | `tests/e2e/pixel-stitch-<name>.spec.ts`; `TD:<name>` = `tests/desktop/<name>.spec.ts` |

## 0. Data model facts this part relies on

- A project has `canvasSize` (square board: 16, 32, 64 or 128), `fps`, `currentFrameIndex`, `frames[]`, and optional `exportSettings` and `onionSettings` (`TY:52-65`, `TY:90`).
- A frame is `{ id, layers[] }`. **Every frame has its own layer list.** Layer operations act on the current frame only (`ED:310-328`).
- A layer is `{ id, name, data, opacity }`. `data` is a `size × size` grid of strings: `''` = empty, `#RRGGBB` = opaque, `#RRGGBBAA` = partially transparent, upper case (`TY:4-13`, `pixel.ts:33-37`). `opacity` is 0–1; 0 means hidden (there is no separate visibility flag) (`TY:10-12`).
- Compositing (used by every preview and every export): layers in array order, index 0 first (bottom), each skipped if `opacity === 0`, each drawn at `globalAlpha = opacity`, every non-empty pixel filled as a `pixelSize × pixelSize` square (`RN:7-32`).
- Undo history holds at most 10 steps (`TY:104-106`, `ED:212-217`).
- New project defaults: 1 frame, 1 layer named "Layer 1", `fps: 8`, `currentFrameIndex: 0` (`PJ:7-9`, `PR:17-19`).

## 1. Editor layout (one open project = one Workspace)

The page keeps one Workspace mounted per open project tab and shows only the active one; each keeps its own undo history, zoom and tool (`WS:19-24`). Tabs and the start screen are covered elsewhere.

Regions, top to bottom (`WS:395-550`):

1. **Top bar**, 63 px tall, three columns `1fr | auto | 1fr` so the middle group stays centred (`WS:400`).
   - Left: **Undo** and **Redo** buttons with labels (`toolbar.undo`, `toolbar.redo`), each min 86 px wide. Undo disabled when there is nothing to undo; Redo disabled when there is nothing to redo (`WS:402-423`, `ED:205-206`).
   - Middle: zoom group: `−` button (tooltip `canvas.zoomOut`, disabled at zoom ≤ 0.1), a dropdown button showing the zoom as `round(zoom×100)%`, `+` button (tooltip `canvas.zoomIn`, disabled at zoom ≥ 8) (`WS:426-465`, `TY:97-98`). The dropdown (206 px wide) lists "Fit to window" (`canvas.zoomFit`) then 50%, 100%, 200%, 400%, 800%; an item shows a check only on an exact match (tolerance 0.001 for Fit) (`WS:59-75`, `TY:102`). `−`/`+` jump to the next lower/higher preset, or to the min/max if none (`WS:49-57`). Zoom itself belongs to Part B (canvas).
   - Right: **Import** dropdown button (outline, download icon, `toolbar.import`) then **Save** dropdown button (primary colour, upload icon, `save` = "Save"). Both menus are 316 px wide, right-aligned to their button, 6 px below it, 32 px rows, each row an icon + label + a muted hint on the right (`WS:467-518`).
2. **Body row** (`WS:521-546`):
   - Left side panel: the tool toolbar (`Toolbar.vue`, Part B) (`WS:525-527`).
   - Centre stage: the board canvas, and under it the **notice line** (§9) (`WS:531-534`).
   - Right side panel, 328 px wide: colour picker on top (fixed height), a separator, then the **Layers** panel taking the rest. When the window is too short, the whole column scrolls; the layer list keeps a minimum height of 103 px (two rows) (`WS:536-545`, `LP:44-48`, `LP:72-79`).
3. **Footer**: the **Animation** panel (collapsible drawer) (`WS:548-550`).
4. Modal windows owned by the workspace: Export PNG, Export GIF, Export sprite sheet, Import image (size choice), Import sprite sheet, and the "Exporting GIF…" progress window (`WS:552-621`).

Behaviour at this level:
- When a tab stops being the active one, its playback stops (`isPlaying = false`) (`WS:41-45`).

## 2. Menus

### 2.1 Import menu (order, label, hint, action) (`WS:343-347`)

| # | Label (key) | Hint (key) | Icon | Action |
|---|---|---|---|---|
| 1 | "Project" (`files.project`) | "opens in a new tab" (`files.projectImportHint`) | folder-open | Open a project file (§7.1) |
| 2 | "Image" (`files.image`) | "PNG or JPG, becomes pixels" (`files.imageHint`) | image-plus | Import image (§7.2) |
| 3 | "Sprite sheet" (`files.sheet`) | "a sheet becomes frames" (`files.sheetImportHint`) | grid-2x2-check | Open the Import sprite sheet window (§7.3) |

All items are always enabled.

### 2.2 Save menu (order, label, hint, action) (`WS:349-359`, pinned by `T:submit:34-41`)

| # | Label (key) | Hint | Icon | Action |
|---|---|---|---|---|
| 1 | "Save & Submit to Endless Studios" (`submit.label`) | none | send | Save & Submit (§6) |
| 2 | "Project" (`files.project`) | the file name it will suggest, e.g. "Untitled 1.tps" (`projectFileName(name)`, truncated at 160 px) | save | Save project file (§5.5) |
| 3 | "PNG" (`files.png`) | "the current frame" (`files.pngHint`) | image-down | Open Export PNG window (§5.1) |
| 4 | "GIF" (`files.gif`) | "the whole animation" (`files.gifHint`) | file-image | If only 1 frame: error notice `addMoreFrames`, no window. Else open Export GIF window (§5.2) (`WS:131-140`) |
| 5 | "Sprite sheet" (`files.sheet`) | "every frame on one sheet" (`files.sheetExportHint`) | grid-2x2-plus | Open Export sprite sheet window (§5.3) |

All items are always enabled (GIF reacts with a notice instead of being disabled). There is no separate "Open" menu; opening a project file is Import → Project.

## 3. Keyboard handled at the workspace level

Listener is on the window, not the canvas, so it works while focus is in a layer-name field or on a button. Only the active tab reacts (`WS:361-392`). `meta` = Ctrl or Cmd.

| Keys | Effect |
|---|---|
| meta+`z` (no Shift) | Undo (prevents default) (`WS:371-373`) |
| meta+`y`, or meta+Shift+`z` | Redo (`WS:374-376`). **Unverified:** the check compares `event.key === 'z'` with Shift held; browsers usually report `'Z'` then, so meta+Shift+Z may not actually redo. meta+Y works. |
| Escape | Cancels any selection/paste/clipboard and **always** shows info notice "Selection cancelled" (`toast.selectionCancelled`), even if nothing was selected (`WS:377-379`, `ED:600-605`) |
| meta+`c` / meta+`x` | Only if a selection is in "selected" state: copy / cut (`WS:380-383`) |
| meta+`v` | Only if the clipboard has content and the Select tool is active: begin paste (`WS:384-388`) |

Note that the Escape handler runs even while typing in a field (e.g. it also fires when Escape cancels a layer rename) (`WS:377`).

## 4. Layers panel

### 4.1 Layout
- Header "Layers" (`layers.title`) with an **Add** button (`layers.add`, plus icon, tooltip "Create a new layer" `layers.addTooltip`) (`LP:49-61`).
- List of rows, 8 px apart, scrolling vertically (`LP:74-94`). Row order = array order: **the first row (top of the list) is index 0, the bottom-most layer in compositing**; the last row is drawn on top (`LP:63-65`, `RN:19`).
- Row content, left to right (`LR:100-209`): drag grip (grip-vertical icon, tooltip "Drag to reorder, or use the arrow keys" `layers.reorder`, aria "Reorder {name}"); the name (Jersey font, 20 px, truncated; tooltip "Double-click to rename"); an opacity badge `NN%` shown **only when opacity < 1** (`LR:148-155`); an eye button (eye icon, eye-off at 0) that opens the opacity popover; a hold-to-confirm delete button.
- A hidden layer (opacity 0) draws its row at 45% opacity (`LR:103`). The selected row uses the selected style.

### 4.2 Operations

| Operation | Trigger | Rule | Undo | Notice |
|---|---|---|---|---|
| Select | Click the row (`LR:104`) | `currentLayerIndex = index` | no | none |
| Add | Add button (`LP:57`) | Appends a new empty layer, opacity 1, at the **end** of the current frame's list (top of compositing) and selects it. Name = `"Layer " + (max(N_layers, highest existing "Layer N" number) + 1)`; id = highest id + 1 (`ED:310-328`) | yes, "add layer" | "Layer added" `toast.layerAdded` |
| Delete | Hold the delete button 1 s (pointer, or Space/Enter held) (`HC:16`, `HC:109-122`); disabled when the frame has 1 layer (`LR:202-206`) | Removes the layer; `currentLayerIndex = min(currentLayerIndex, newLength-1)` (index is kept, not re-pointed at the same layer) (`ED:330-342`) | yes, "delete layer" | "Layer deleted"; if only 1 layer: error "You can't delete the last layer" (unreachable from UI since the button is disabled) |
| Rename | Double-click the name, or Enter / F2 while the name has focus (`LR:61-65`, `LR:140-141`) | A text field replaces the name, pre-filled and fully selected. Enter or losing focus commits the **trimmed** text if non-empty and different; Escape cancels (`LR:39-59`, `LR:129-132`). No length limit. | **no** (not recorded) | none |
| Hide / show | Eye button → popover → toggle button at the left of the slider (`LR:157-184`) | Hide: remember current opacity (per layer id, this session only, not saved) and set 0. Show: restore remembered opacity, else 1 (`ED:344-358`) | no | none |
| Opacity | Popover slider 0–1, step 0.05, readout `round(opacity×100)%` (`LR:185-196`) | Sets `opacity` directly; 0 = hidden (`ED:360-363`) | no | none |
| Reorder by drag | Drag starts **only from the grip** (`LR:17-21`, `LR:90-91`, `LR:115`) | The list reorders live while dragging; selection follows the selected layer object (`ED:412-431`). One undo step is recorded when the row is released, comparing against the order at drag start (`ED:382-404`, `LR:98`). Dropped/invalid orders that aren't a permutation are ignored (`ED:416-422`). | yes, "move layer" (one step per drag) | none |
| Reorder by keys | ArrowUp / ArrowDown on the focused grip (`LR:71-78`) | Moves the layer one place; nothing at either end. **Selection moves to the moved layer** (`currentLayerIndex = to`) and focus stays on its grip (`ED:372-380`, `LP:36-40`) | yes, "move layer" | none |

Limits: minimum 1 layer per frame; **no maximum** number of layers (no check in `ED:310-328`). There is **no duplicate-layer** operation in the current UI (no such function in `ED`).

Undo/redo of layer and frame changes shows "Undo: {action}" / "Redo: {action}" (`toast.undid`/`toast.redid`, action words from `history.*`), and restores the frame/layer cursor that was current before/after the change (`ED:242-260`). Pixel steps show no notice.

## 5. Frames and animation

### 5.0 Animation panel (footer drawer) (`AP`)
- Closed by default (`ED:160`). Closed: one 66 px bar: play/pause button, title "Animation" (`frames.title`), count "{n} frame(s)" (`frames.count`), and at the right "Click to open the timeline" + chevron-up (`AP:35-63`). The whole bar is a button: click, Enter or Space toggles open (`AP:27-29`, `AP:41-43`).
- Open: the same bar with "Click to fold it away" + chevron-down (`AP:69-97`), a separator, then three areas 14 px apart (`AP:104-192`):
  1. **Preview** (label "PREVIEW", `preview.title`): a 104 px-wide box, max 116 px tall, showing the **current frame** composited on a checkerboard (96×96 backing canvas, 8 px squares, nearest-neighbour) (`AP:107-112`, `APV:10-20`). It is not a separate player: it follows the frame cursor, which playback advances.
  2. **Frame strip** (§5.1).
  3. **Onion skinning + FPS** side by side (§5.3, §5.2).
- The play button works whether the panel is open or closed (`AP:45-53`, `ED:162-165`).

### 5.1 Frame strip (`FS`, `FT`)
- Horizontal, scrolls sideways, tiles 10 px apart (`FS:64`). Each tile is 104×116 px: an 88×88 thumbnail (checkerboard 8 px + composited frame), then the frame number `index+1`, then two actions: **Duplicate** (copy icon, tooltip "Duplicate this frame") and **Delete** (hold 1 s; disabled when there is 1 frame) (`FS:65-107`, `FT:50-67`).
- Tile outline: selected = ink border + selected fill; within onion reach before the current frame = cornflower `#6556f0`-family border; after = teal border; otherwise ink border (`FS:45-57`, `FT:34-39`, test `T:onion:133-136`).
- After the last tile: a dashed "add" tile with a plus, tooltip "Create a new animation frame" (`FS:109-122`).

| Operation | Trigger | Rule | Undo | Notice |
|---|---|---|---|---|
| Select | Click a tile | `currentFrameIndex = index`, `currentLayerIndex = 0` (`ED:506-509`) | no | none |
| Add | Add tile | Appends a frame with one empty "Layer 1" at the end, selects it, layer 0 (`ED:455-462`) | yes, "add frame" | "Frame added" |
| Duplicate | Copy button | Deep copy inserted **right after** the source, becomes current; layers keep names/opacity, get new ids; `currentLayerIndex` is **not** reset (`ED:477-492`) | yes, "duplicate frame" | "Frame duplicated" |
| Delete | Hold delete 1 s (disabled at 1 frame) | Removes; `currentFrameIndex = min(current, newLength-1)`, layer 0 (`ED:464-475`) | yes, "delete frame" | "Frame deleted" (error "You can't delete the last frame" if 1, unreachable) |
| Reorder | Drag a tile and drop it on another tile (HTML drag) | **Move** (not swap) from→to; the current frame follows the frame being edited (`FS:35-43`, `ED:494-504`). No keyboard reorder for frames. | yes, "move frame" | none |

Limits: minimum 1 frame; **no maximum**.

### 5.2 Playback and FPS
- FPS: slider min **1**, max **30**, step 1, value shown beside it; label "FPS" (`preview.fps`), tooltip "Adjust the playback speed in frames per second" (`AP:175-191`). Default **8** (`ED:121`, `PJ:8`). FPS is saved in the project.
- Play/pause toggles `isPlaying` (tooltip/aria "Play the animation" / "Pause the animation") (`AP:9-11`). Starts paused (`ED:156`).
- While playing and the project has ≥ 2 frames, a timer every `1000 / fps` ms sets `currentFrameIndex = (current + 1) % frameCount` — **always loops**, from whatever frame is current (`ED:173-185`). With 1 frame the button still toggles but nothing advances.
- Changing fps or the frame count while playing restarts the timer at the new rate (`ED:178-179`).
- Playback moves the shared cursor, so the board, strip highlight and preview all follow (`ED:162-165`). It does not change `currentLayerIndex`.
- Playback stops when the tab becomes inactive (`WS:43-45`).

### 5.3 Onion skin controls (`AP:123-171`, `ON`)
- "Onion skinning" switch (tooltip "Show ghosts of the neighbouring frames while you draw"). Default off; **on/off is not saved** (`ED:189-192`).
- Only while on, three rows appear:
  - "Previous" (cornflower swatch) number stepper, min **0**, max **5**, tooltip "How many frames before this one show as ghosts".
  - "Next" (teal swatch) number stepper, min **0**, max **5**.
  - "Strength" slider min **10**, max **80**, step 1, readout "{value}%".
- Defaults: previous 1, next 1, strength 30 (`ON:3-9`, `T:onion:88-101`).
- Saved per project only when different from the defaults; a saved value that is not an integer in range falls back to its default field by field (`ED:684`, `ON:19-26`, `T:onion:182-191`).
- Ghost opacity on one side, nearest first: `strength/100 × (count − step)/count` for step 0..count-1 (e.g. 3 ghosts at 50% → 50, 33, 17%) (`ON:34-41`). Ghosts are drawn farthest first, each frame flattened to a single tint (previous `#6556f0`, next `#00bba7`) at that alpha times each layer's opacity, under the current frame; frames beyond the ends are skipped (no wrap) (`CV:21-22`, `CV:125-150`, `RN:16-27`). Pinned by `T:onion:114-131`.

## 6. Save & Submit to Endless Studios (`WS:309-339`)

1. Render the **current frame** to PNG at **×1, transparent**, ignoring the remembered PNG settings (`WS:313-320`).
2. Show the Save window with suggested name `pixel-art-frame-{currentFrameIndex+1}.png`, filter "PNG image" (`.png`) (`WS:323-327`, `FT2:15-19`).
3. Cancelled: stop, nothing opens, no notice (`WS:328`, `TD:save-and-submit:51-61`).
4. Write failed: error notice "Couldn't save the file there. Pick another folder, or check that there's free space." (`toast.failedToSaveFile`); nothing opens (`WS:329-332`, `TD:save-and-submit:63-70`).
5. Saved: open `https://studio.endlessstudios.com` outside the tool (web: new tab with `noopener,noreferrer`; desktop: the system browser via the shell, only after the file write) (`WS:311`, `WS:334`, `BH:73-76`, `DH:191-193`, `TD:save-and-submit:38-48`). Then success notice "Image saved, opening Endless Studios" (`submit.notice`).
6. If opening the URL fails: error notice "Image saved, but Endless Studios didn't open. Go to studio.endlessstudios.com to submit it." (`submit.openFailed`) (`WS:336-337`, `TD:save-and-submit:72-78`). On the web this cannot fail (`BH:70-72`).
- It does not show "Frame exported". Pinned output: 32×32 PNG for a 32 board, painted pixel alpha 255, empty pixel alpha 0 (`T:submit:43-75`).

## 7. Export

### 7.0 Shared export window (`EW`)
Used for PNG and GIF (preview beside the options) and the sprite sheet (preview above, "stacked") (`EW:6-38`).
- Title: "Export PNG" / "Export GIF" / "Export sprite sheet" (`export.pngTitle`, `export.gifTitle`, `export.sheetTitle`). Close X button.
- Preview (PNG/GIF): a 160 px square of the current frame: white fill when White background is on, else checkerboard (10 px squares); frame flattened at 1:1 then stretched nearest-neighbour (`EP:26-56`, `EW:98-100`). It updates live with the switch.
- **Scale** select: 9 items `×1, ×2, ×4, ×6, ×8, ×10, ×12, ×14, ×16` (`ES:3-6`), each item showing the output size on the right, `"{w} × {h} px"` (`export.pixels`) (`EW:65-73`, `T:export:129-134`). All nine visible without scrolling.
- **White background** switch (`export.whiteBackground`).
- **Output size** readout: `{width×scale} × {height×scale} px` (`EW:128-131`).
- Footer: **Cancel** (outline) and **Export** (primary) (`EW:138-143`).
- Each time it opens, controls reset to the project's remembered settings for that window; Cancel or closing changes nothing (`EW:57-63`, `T:export:155-158`).
- Export: hands back `{scale, whiteBackground}` and closes. The workspace then **remembers** those settings for that window kind *before* writing the file, so they stick even if the Save window is then cancelled (`WS:97-105`, `WS:142-145`, `WS:239-240`).

### 7.1 Remembered export settings (`ES`, `ED:688-694`)
- Three independent entries per project: `png`, `gif`, `sheet`, each `{ scale, whiteBackground }`. Defaults `{ scale: 1, whiteBackground: false }` (`ES:8`).
- Stored in the project (autosave and `.tps` file) under `exportSettings`, but **only once a window has been used**; an unused kind is absent (`ED:122-124`, `ED:683`, `TY:58-61`). Example saved value: `{"png":{"scale":8,"whiteBackground":true}}` (`T:export:181`).
- Reading: an entry whose scale is not one of the 9 values falls back to 1; `whiteBackground` is true only if it is literally `true` (`ES:15-23`, `T:export:193-215`). On load, invalid kinds are dropped (`ES:26-34`).
- Settings are per project, so another project starts at ×1 transparent (`T:export:160-165`). The sprite sheet's column count is **not** remembered (`SEW:28-33`).

### 7.2 Rendering rule shared by PNG, GIF and sheet (`RN:48-69`)
- Canvas `canvasSize×scale` square. If white background: fill `#FFFFFF` first. Then composite layers with each board pixel as a `scale×scale` block — whole-number scale, no resampling, no smoothing (`RN:48-50`, `T:export:138-144`).
- Partially transparent pixels and layer opacity blend over white (white bg) or stay translucent (transparent bg).

### 7.3 PNG (`WS:79-105`)
- Exports the **current frame only**.
- Suggested name `pixel-art-frame-{currentFrameIndex+1}.png`, filter "PNG image" (`WS:88-89`).
- Saved: success notice "Frame exported" (`toast.frameExported`). Cancelled Save window: no notice. Write error: `failedToSaveFile` (error) (`WS:91-94`).
- Pinned: ×1 → 32×32, painted pixel `#FF00FF` full alpha, empty transparent; ×4 + white → 128×128, the pixel's 4×4 block fully magenta corner to corner, empty area white (`T:export:112-145`).

### 7.4 GIF (`GIF`, `WS:107-145`)
- Guard: 1 frame → error notice "Add more frames to make an animation" (`toast.addMoreFrames`), no window (`WS:134-138`, `T:export:252-255`).
- Window extra readout under Output size: "Animation" / "{n} frames · {fps} FPS" (`export.framesAtFps`, singular "frame" for 1) (`WS:573-578`, `T:export:265`).
- Process: each frame rendered per §7.2 at the chosen scale and background, then every pixel's alpha is rounded: **alpha ≥ 128 → 255, else 0** (RGB untouched) (`GIF:5-12`, `GIF:24-28`). GIF size = rendered frame size.
- Frame delay: `round(1000 / fps)` ms passed to the encoder (`GIF:38`). The encoder (modern-gif 2.1.0) writes `delay / 10` into a 16-bit field via bitwise ops, i.e. truncates to centiseconds: fps 8 → 125 ms → **12 cs**; fps 30 → 33 ms → 3 cs (`node_modules/modern-gif/dist/index.mjs:1008`, `:783-785`). Same delay for every frame.
- Loop: encoder defaults to GIF89a with the NETSCAPE2.0 block, `loopCount 0` = **loop forever** (`index.mjs:829-834`, `:866-873`). Palette: up to 255 colours per frame plus transparency, quantised by the encoder (`index.mjs:1194-1196`; exact quantiser behaviour unverified).
- Progress window "Exporting GIF…" (`exportingGif`), no close button, not dismissible, a progress bar and `NN%`: rises to 50% while frames are rasterised, then sits at 50% during encoding, then 100% (`WS:607-621`, `GIF:14-16`, `GIF:26`, `GIF:42`). Closes when done.
- Suggested name `pixel-art-animation.gif`, filter "GIF animation" (`.gif`) (`WS:121`, `FT2:21-25`). Saved: "GIF exported". Any failure (encode or write): error "Couldn't export the GIF" (`toast.failedToExportGif`) (`WS:123-124`).
- **What the modern-gif patch guarantees** (`patches/modern-gif+2.1.0.patch`): the encoder crops every frame to its painted area. Unpatched, the left/right transparency scan ignored the bottom row, and a region exactly one row tall was collapsed to nothing, so lone pixels on a frame's last painted row (or on a row of their own) vanished. The patch scans `y <= bottom` and never collapses a one-row region. Guarantee: **every opaque pixel of every frame appears in the GIF, at ×1 too, transparent or white**. Pinned by `T:export:300-332`. A Godot encoder must give the same result (or not crop frames at all).
- Pinned output: 2 frames 16×16 each with a 2×2 magenta square, transparent elsewhere; ×4 + white → 64×64 with 8×8 blocks and white elsewhere (`T:export:248-298`).

### 7.5 Sprite sheet export (`SEW`, `SS:14-41`, `WS:232-249`)
- Window (stacked layout): preview of the whole grid on top, then **Columns** number stepper (min 1, default **4**, reset to 4 on every open, not remembered), Scale, White background, then readouts "Grid" `{columns} × {rows}` and "Output size" (`SEW:28-36`, `SEW:78-89`, `EW:126-133`).
- `columns = max(1, value)`; `rows = ceil(frameCount / columns)`. Columns are **not** capped at the frame count, so extra columns add empty cells (`SEW:35-36`; 3 frames at 4 columns → 4×1 grid, `T:export:340-352`).
- Layout: frame `i` goes to column `i % columns`, row `floor(i / columns)`, row-major, left to right then top to bottom. Cell size = `canvasSize × scale`. **No padding, no spacing, no margin.** Sheet = `cell×columns` by `cell×rows` (`SS:20-38`).
- Background: white fills the **whole sheet**, empty trailing cells included; otherwise everything not painted is transparent (`SS:28-33`, `T:export:363-371`).
- Window preview: one cell per grid slot including empties, each `min(120, max(24, floor(458 / columns)))` px, sharing one border, scrolling past 242 px tall (`SEW:38-44`, `SEW:61-76`).
- Suggested name `sprite-sheet.png`, filter "PNG image". Saved: "Sprite sheet exported". Failure: error "Couldn't export the sprite sheet" (`WS:239-249`).

### 7.6 Project file save (`PE:118-132`, `WS:283-293`)
- Suggested name = project name with any run of `\ / : * ? " < > |` replaced by `-`, trimmed, plus `.tps`; empty → `pixel-stitch-project.tps` (`PE:120-123`). Content: the project JSON, pretty-printed with 2-space indent. Filter "Pixel Stitch project" (`.tps`, `.json`) (`FT2:10-13`).
- Saved: "Project saved". Write failure: `failedToSaveFile` (error). Cancel: nothing.

### 7.7 File names produced (summary)

| Export | Name |
|---|---|
| PNG, and Save & Submit | `pixel-art-frame-{n}.png`, n = current frame number from 1 |
| GIF | `pixel-art-animation.gif` |
| Sprite sheet | `sprite-sheet.png` |
| Project | `{sanitised project name}.tps` |

On the web these are download names; on desktop they are the Save dialog's suggested names (`BH:58-63`, `DH:173-178`).

## 8. Import

### 8.1 Import → Project (`WS:295-307`, `PE:134-149`)
- Open window filtered to `.tps`/`.json`. The file opens as a **new project in a new tab** (made active); the drawing on screen is never replaced.
- Project name = file name minus a trailing `.tps`/`.json` (case-insensitive), trimmed, max 40 chars; empty → next "Untitled N" (`PE:145`, `TP:9-11`, `TP:102-104`).
- Accepted only if `version === 1`, `canvasSize`, `fps`, `currentFrameIndex` are numbers and `frames` is a non-empty array (`PE:20-31`). Pixels are normalised to the grid format (`PE:144`).
- An unreadable or invalid file is **silently ignored** (returns null, no notice) (`PE:141-148`). Only a failure of the Open window itself shows error "Couldn't open that file" (`toast.failedToOpenFile`) (`WS:299-304`).
- Loading: legacy `visible:false` layers become opacity 0; export and onion settings are cleaned; `currentFrameIndex` clamped; current layer 0; history cleared (`ED:696-716`).

### 8.2 Import → Image (`WS:147-230`, `IS`, `ISW`)
Accepted types: png, jpg, jpeg, gif, webp, bmp (`FT2:27-31`). Cancelled Open window: nothing. Decode failure: error "Couldn't import that image" (`toast.failedToImport`) (`WS:180-182`).

**When the Import image window appears** (`IS:20-23`): image is square (`width === height`), its size is one of 16, 32, 64, 128, and it differs from the board size. Otherwise (same size, non-square, or another size such as 48) it goes straight to "fit into this board" with no window (`T:import-size:127-144`).

**Rasterising rule** (used by both previews and both choices) (`IS:30-54`, `WS:155-177`): draw the image stretched to `size×size` with smoothing off (nearest neighbour), then per pixel: **alpha ≤ 128 → empty; otherwise `#RRGGBB` upper case, alpha dropped** (fully opaque). Non-square images are stretched, not letterboxed. Note the asymmetry with GIF export, where exactly 128 counts as opaque.
- Nearest-neighbour sampling follows the browser's `drawImage`: destination pixel `x` reads source pixel `floor((x + 0.5) × src / dst)` (unverified formula, but consistent with the test: a 10×10 red block in a 64 image becomes 5×5 = 25 pixels on a 32 board, `T:import-size:105-113`).

**The window** (`ISW:35-79`): title "Import image" (`importSize.title`), close X. Body: file name + "{size} × {size}". Two previews, 200 px each (§7.0 preview look, checkerboard background):
- "New project": the image rasterised at its own size (1:1), caption "{imageSize} × {imageSize}", accessible name "The image as a new {size} × {size} project".
- "This board": the image rasterised to the board size, caption "{boardSize} × {boardSize}", accessible name "The image fitted into this {size} × {size} board".
Footer: **"Fit into this board"** (outline, left) and **"Open as new project"** (primary, right).

Outcomes:
- **Open as new project** (`WS:219-225`): creates a project named after the file minus its last extension (`button-64.png` → `button-64`; `Hero idle.png` → `Hero idle`), board = image size, 1 frame, 1 layer "Layer 1" holding the rasterised image, fps 8; opens it in a new active tab. That new tab shows the success notice "Opened {file} as a new {size} × {size} project" (`importSize.opened`) when it mounts (`WS:227-230`, `IS:70-82`). The original board is untouched (`T:import-size:71-103`, `TD:import-size`).
- **Fit into this board**: same as the no-window path below.
- **Closing** (X, Escape, click outside) without a choice: **nothing is imported, no notice** (`WS:213-217`, `T:import-size:115-125`).

**Fit into this board / no-window path** (`WS:155-179`): the rasterised board-size grid **replaces the current layer of the current frame entirely** (pixels outside the image's painted area become empty). One undo step (pixels). Success notice "Image imported" (`toast.imageImported`).

### 8.3 Import → Sprite sheet (`SSM`, `WS:251-281`, `SS:43-76`)
Window "Import sprite sheet" (`sheet.importTitle`) (`SSM:63-113`):
- "Image file": button "Choose image" (Open window, image types) and the chosen file name, or "No file chosen". Cancelling the Open window keeps the earlier choice. If the Open window itself errors, the field shows "Couldn't open that file" under it (`SSM:43-55`, `SSM:71-90`).
- "Columns": stepper, min 1, default **4**.
- "Rows": stepper, min 1, default `max(1, ceil(currentFrameCount / 4))`.
- All fields reset on every open (`SSM:30-38`).
- Footer: Cancel, and **Import** (primary, disabled until a file is chosen). Import closes the window; values below 1 are clamped to 1 (`SSM:57-60`).

Cutting rule (`WS:261-270`, `SS:43-76`):
- `frameWidth = floor(imageWidth / columns)`, `frameHeight = floor(imageHeight / rows)`. Leftover pixels at the right/bottom are ignored.
- Produces exactly `columns × rows` frames, in row-major order, **empty cells included**.
- Each cell is copied **1:1 from its top-left corner, no scaling**: only the first `min(frameWidth, board)` columns and `min(frameHeight, board)` rows are read; a bigger cell is cropped, a smaller cell leaves the rest of the board empty.
- Pixel rule: alpha 0 → empty; otherwise colour **with alpha kept**: `#RRGGBB` if alpha 255, else `#RRGGBBAA` (`SS:61-66`, `pixel.ts:33-37`).
- Each frame gets one layer "Layer 1", opacity 1.
- The imported frames **replace all frames** of the project; current frame 0, layer 0; **undo history is cleared** (not undoable); fps and board size unchanged (`WS:273-276`).
- Notice (success): "Imported {count} frames from the sprite sheet" (`toast.importedFrames`) (`WS:277`). Decode failure: error "Couldn't import that sprite sheet" (`toast.failedToImportSpriteSheet`).

There are no other image import paths in the editor: no drag-and-drop of files and no clipboard image paste (searched `app/**/*.vue` for drop/paste/dataTransfer handlers; the only drops are frame reorder and colour swatches). The start screen's examples open bundled projects (covered elsewhere).

## 9. Notices (`NB`, `ED:80-113`)

- A strip at the foot of the canvas area, at least 28 px tall even when empty (4 px padding above and below one 20 px line), right-aligned, 13 px text with a 14 px icon centred on the first line. A notice too long for the width wraps, and the strip grows with it (the canvas above gives up the height), so no line is clipped or drawn over the board; the icon never shrinks. Icons: success = check (muted ink), info = info icon (muted ink), error = triangle-alert in the error red (`NB:13-48`). Fades in 4 px up, out 4 px further up, 0.18 s (`NB:36-39`). Announced politely to screen readers.
- A new notice replaces the current one immediately. It clears after **2600 ms** (success/info) or **5000 ms** (error) (`ED:93-105`).

Notices raised by this part's features:

| Key (`toast.` unless shown) | Text | Colour | When |
|---|---|---|---|
| `layerAdded` / `layerDeleted` | Layer added / Layer deleted | success | §4.2 |
| `cannotDeleteLastLayer` / `cannotDeleteLastFrame` | You can't delete the last layer / frame | error | delete with 1 left (UI disables it) |
| `frameAdded` / `frameDeleted` / `frameDuplicated` | Frame added / deleted / duplicated | success | §5.1 |
| `undid` / `redid` | Undo: {action} / Redo: {action} | success | undo/redo of a layer or frame step |
| `selectionCancelled` | Selection cancelled | info | every Escape |
| `frameExported` | Frame exported | success | PNG saved |
| `addMoreFrames` | Add more frames to make an animation | error | GIF with 1 frame |
| `gifExported` / `failedToExportGif` | GIF exported / Couldn't export the GIF | success / error | §7.4 |
| `spriteSheetExported` / `failedToExportSpriteSheet` | Sprite sheet exported / Couldn't export the sprite sheet | success / error | §7.5 |
| `projectSaved` | Project saved | success | §7.6 |
| `failedToSaveFile` | Couldn't save the file there. Pick another folder, or check that there's free space. | error | PNG, project or Save & Submit write failed |
| `failedToOpenFile` | Couldn't open that file | error | Open window failed (project import) |
| `imageImported` / `failedToImport` | Image imported / Couldn't import that image | success / error | §8.2 |
| `importedFrames` / `failedToImportSpriteSheet` | Imported {count} frames from the sprite sheet / Couldn't import that sprite sheet | success / error | §8.3 |
| `importSize.opened` | Opened {file} as a new {size} × {size} project | success | in the new tab, §8.2 |
| `submit.notice` / `submit.openFailed` | see §6 | success / error | §6 |

Keys present in `en.json` but not used by this part's code (do not port as features): `files.projectHint`, `sheet.summary`, `sheet.exportTitle`, `toast.projectLoaded`, `frames.collapse`, `toolbar.importImage`, `toolbar.exportGif`, `toolbar.exportSpriteSheet`, `toolbar.importSpriteSheet`, `toolbar.submit`, `toolbar.submitTooltip`, `savePng`, `openProject`, `saveProject` (no `t('pixelStitch.<key>')` call found in `app/`).

## 10. Godot mapping notes

- **Grid → Image.** Keep each layer as an `Image` (`FORMAT_RGBA8`, `size×size`) or a `PackedByteArray`; the `.tps` format still needs the string grid (`''`, `#RRGGBB`, `#RRGGBBAA`) on save/load. Composite with `Image.blend_rect` per layer after scaling the layer's alpha by its opacity (premultiply manually; `blend_rect` has no global alpha). Match the browser's 8-bit rounding closely enough; exact canvas rounding for semi-transparent pixels is unverified.
- **Scaling exports.** Build the ×1 image, then `img.resize(w*scale, h*scale, Image.INTERPOLATE_NEAREST)`. Integer scales only (1,2,4,…,16). For white background, start from `Image.create(..., FORMAT_RGBA8)` filled with `Color.WHITE` and blend the frame on top.
- **PNG.** `Image.save_png(path)` (or `save_png_to_buffer()` when the file goes through `EditorFileDialog`). In an editor plugin, use `EditorFileDialog` with `FILE_MODE_SAVE_FILE`, `current_file` = the suggested name, filters `"*.png ; PNG image"`, `"*.gif ; GIF animation"`, `"*.tps, *.json ; Pixel Stitch project"`, `"*.png, *.jpg, *.jpeg, *.gif, *.webp, *.bmp ; Image"`. Godot's `Image.load()` does not decode GIF; either drop `gif` from the import filter or add a decoder (decision needed).
- **GIF writer.** Godot 4 has no GIF encoder. Options: (a) write a small GDScript GIF89a encoder (LZW + one local palette per frame + transparent index + NETSCAPE2.0 loop block + Graphic Control Extension with delay in centiseconds, disposal 2); pixel art usually has < 256 colours, so a frame palette can be built by exact colour counting and only fall back to quantisation when over 255; (b) a GDExtension wrapping a C library such as `gifenc` or `msf_gif`; (c) an addon from the Asset Library (e.g. a "GIF exporter" addon) after checking licence and Godot 4.7 support. Whichever is chosen must: apply the alpha ≥ 128 rule before encoding, use `floor(round(1000/fps)/10)` centiseconds, loop forever, and keep every opaque pixel (do not reproduce modern-gif's crop bug; simplest is to not crop frames).
- **Image import resampling.** `Image.load_from_file()` (or `load_png_from_buffer` etc.), `convert(FORMAT_RGBA8)`, `resize(board, board, Image.INTERPOLATE_NEAREST)`, then apply alpha ≤ 128 → empty, else opaque. Check Godot's nearest sampling against the 64→32 test (10×10 block → 5×5); if it picks even source pixels instead of odd ones, sample manually with `floor((x+0.5)*src/dst)`.
- **Sprite sheet import.** `Image.get_region(Rect2i(col*fw, row*fh, min(fw,board), min(fh,board)))`, blit at (0,0) into an empty board image; keep alpha.
- **Windows.** Export windows: `ConfirmationDialog` (OK = "Export", Cancel) with an `OptionButton` for Scale (item text "×N", size shown in the label or as a second column), a `CheckButton` for White background, `Label`s for readouts, a `TextureRect` (`texture_filter = TEXTURE_FILTER_NEAREST`) for the preview. Import image window: `ConfirmationDialog` with OK = "Open as new project" and `add_button("Fit into this board")` via the `custom_action` signal; treat `canceled`/close as "import nothing". Sprite sheet import: `ConfirmationDialog` with `SpinBox`es (min 1) and a file button; disable OK (`get_ok_button().disabled`) until a file is chosen. GIF progress: an `AcceptDialog` with its OK button hidden plus a `ProgressBar`, or `EditorProgress`/`EditorInterface` progress tasks. Hold-to-confirm delete has no stock equivalent; a `Button` with a 1 s `Timer` started on `button_down` and stopped on `button_up` reproduces it.
- **Menus.** `MenuButton` with `get_popup()`; add items in the orders of §2 with icons; put the hint in the item text or tooltip (`PopupMenu.set_item_tooltip`) since `PopupMenu` has no right-aligned hint column.
- **Layers list.** `Tree` (one column per control: grip/name/opacity badge/eye/delete via `TreeItem` buttons) or a `VBoxContainer` of custom row scenes; `ItemList` cannot hold per-row buttons. Remember row 0 is the bottom layer. Rename via `Tree` editable cells or a `LineEdit` swapped in on double-click/F2. Drag reorder via `_get_drag_data`/`_can_drop_data`/`_drop_data`; record one undo step per drop. Use `EditorUndoRedoManager` only if it can coexist with the tool's own 10-step history semantics; otherwise keep the custom history (decision needed).
- **Frame strip.** `ScrollContainer` (horizontal) + `HBoxContainer` of tile scenes with `TextureRect` thumbnails, drag-and-drop between tiles for move.
- **Playback.** A `Timer` with `wait_time = 1.0 / fps`, restarted on fps or frame-count change; stop it when the plugin's main screen is hidden.
- **Opening the Studio URL.** `OS.shell_open("https://studio.endlessstudios.com")`; it returns an `Error`, so a non-`OK` result maps to the `submit.openFailed` notice.
- **Notices.** A `Label` + icon in a fixed-height bar under the board, cleared by a one-shot `Timer` (2.6 s / 5 s).
