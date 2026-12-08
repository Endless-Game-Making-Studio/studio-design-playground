# Pixel Stitch rebuild spec — Part A: data model, file formats, storage, projects & tabs, desktop host

Source of truth: repo `apps/studio-new`, branch `main`, commit `98877bc`. Every rule cites `path:line`. Paths are relative to the repo root unless they start with `OLD:`, which means the original React app (`endlessm/threadbare-pixelstitch`, local clone at `C:/Users/bcsfr/AppData/Local/Temp/tps`).

"Unverified" means the code read for this part does not settle the point.

---

## 1. Data model

### 1.1 Types

| Type | Fields | Source |
|---|---|---|
| `PixelGrid` | `string[][]`, indexed `grid[y][x]` (row-major: outer array = rows, top row first) | `app/composables/pixelStitch/types.ts:4`; `y`/`x` order from `usePixelStitch.ts:615` (`layer.data[y]?.[x]`) |
| `Layer` | `id: number`, `name: string`, `data: PixelGrid`, `opacity: number` | `types.ts:6-13` |
| `Frame` | `id: number`, `layers: Layer[]` | `types.ts:15-18` |
| `ProjectData` | `version: 1`, `canvasSize: number`, `fps: number`, `currentFrameIndex: number`, `frames: Frame[]`, optional `exportSettings`, optional `onionSettings` | `types.ts:52-65` |
| `ExportSettings` | `scale: number`, `whiteBackground: boolean` | `types.ts:37-40` |
| `ExportKind` | `'png' \| 'gif' \| 'sheet'` | `types.ts:43` |
| `OnionSettings` | `previous: number`, `next: number`, `strength: number` (percent) | `types.ts:46-50` |
| `ProjectSummary` (list entry, no pixels) | `id: string`, `name: string`, `canvasSize: number`, `createdAt: number`, `updatedAt: number` (ms since epoch) | `types.ts:71-77` |
| `Workspace` | `open: string[]` (tab order), `active: string \| null` (null = start screen) | `types.ts:80-84` |

Rules:

- Grid is square: `canvasSize × canvasSize` (`project.ts:3-5`, `emptyGrid`).
- Layer order in `frame.layers`: index 0 is the first layer created. Draw order (which index is on top) belongs to Part B; unverified here.
- Every frame carries its own full layer stack. Layers are not shared across frames (`project.ts:17-19`, `usePixelStitch.ts:465-474` copies each layer on duplicate).
- `opacity` is 0–1. There is no separate "visible" flag: hidden **is** `opacity: 0` (`types.ts:10-12`).
- Old files carry `visible: boolean` on each layer (`OLD:src/types/canvas.ts`). On load, `visible === false` sets `opacity = 0`, then `visible` is deleted (`usePixelStitch.ts:697-705`). `visible: true` is dropped and the layer keeps its own `opacity`.
- `id` values are numbers. The app uses `Date.now()` for frame ids and new-frame layer ids (`usePixelStitch.ts:457`, `:466-470`, `usePixelStitchProjects.ts:8`); a new layer added to a frame gets `max(existing layer ids) + 1` (`usePixelStitch.ts:321`). Ids only need to be unique within their list; nothing looks them up across the file. Old example files use ids like `1793000000000` (13 digits; exceeds 32-bit int, fits in Godot's 64-bit `int`).

### 1.2 Factories and defaults

| Thing | Value | Source |
|---|---|---|
| New layer | `{ id, name, data: emptyGrid(size), opacity: 1 }` | `project.ts:13-15` |
| New frame | `{ id, layers: [createLayer(size, id, 'Layer 1')] }` — the first layer's id equals the frame id | `project.ts:17-19` |
| New project | `{ version: 1, canvasSize: size, fps: 8, currentFrameIndex: 0, frames: [createFrame(size, Date.now())] }`, no `exportSettings`, no `onionSettings` | `usePixelStitchProjects.ts:7-9` |
| Added layer name | `"Layer N"`, N = 1 + max(number of layers in the frame, highest `N` matched by `^Layer (\d+)$`) | `usePixelStitch.ts:314-325` |
| Layer name `"Layer 1"` | Literal English string, not translated | `project.ts:18` |

### 1.3 Constants and limits

| Constant | Value | Source |
|---|---|---|
| `PROJECT_NAME_MAX` | 40 characters (after trim) | `toolProjects/store.ts:14` (re-exported at `types.ts:86`); applied in `useToolProjects.ts:9-11`; input `maxlength` in `StartScreen.vue:129`, `Threadbare/ProjectTabs.vue:125` |
| `DEFAULT_CANVAS_SIZE` | 32 | `types.ts:88` |
| `CANVAS_SIZES` | 16, 32, 64, 128 | `types.ts:90` |
| `ARTBOARD_SIZE` | 512 px (each size divides it evenly) | `types.ts:92-95` |
| Zoom | `MIN_ZOOM 0.1`, `MAX_ZOOM 8`, presets `0.5, 1, 2, 4, 8` | `types.ts:97-102` |
| `MAX_HISTORY_STEPS` | 10 undo steps (per tab) | `types.ts:104-106` |
| Default fps | 8 | `usePixelStitchProjects.ts:8`, `usePixelStitch.ts:121` |
| fps UI range | 1–30 (number input `:min="1" :max="30"`) | `components/PixelStitch/AnimationPanel.vue:183-184` (UI detail belongs to Part B) |
| Max frames / max layers | None defined. Minimum is 1 frame and 1 layer per frame: deleting the last one shows an error notice (`cannotDeleteLastFrame`, `cannotDeleteLastLayer`) | `usePixelStitch.ts:331-335`, `:462-466` |
| `KEPT_COLOR_COUNT` | 10 kept-colour slots | `color.ts:97` |
| Export scales | 1, 2, 4, 6, 8, 10, 12, 14, 16 | `exportSettings.ts:6` |
| Onion | frames each side 0–5, strength 10–80 (%) | `onionSettings.ts:3-5` |

Canvas size change: setting a different size replaces every layer of every frame with an empty grid of the new size and clears undo history (no resampling, no crop) (`usePixelStitch.ts:576-586`).

---

## 2. Pixel string formats

A pixel is a string; `""` means transparent (`types.ts:1-4`).

### 2.1 Reading (`parsePixel`, `pixel.ts:14-26`)

Input is trimmed first. Accepted:

| Form | Example | Result (RGBA 0–255) |
|---|---|---|
| `#RRGGBB` (case-insensitive) | `#ff00ff` | (255, 0, 255, 255) |
| `#RRGGBBAA` (case-insensitive) | `#FF00FF80` | (255, 0, 255, 128) |
| `rgba(r, g, b, a)` — r/g/b numbers (decimals allowed), `a` 0–1 | `rgba(255, 0, 255, 0.5)` | channels rounded and clamped 0–255; alpha = `round(a*255)` clamped → (255,0,255,128) |
| `rgb(r, g, b)` | `rgb(10, 20, 30)` | alpha 255 |
| `""` or anything else | `red`, `#abc` | `null` (not a colour) |

Regex details: hex `^#([0-9a-f]{6})([0-9a-f]{2})?$` i; css `^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$` i (`pixel.ts:16`, `:22`). Note: the regex accepts `rgb(` with four values and `rgba(` with three. Short hex (`#RGB`) and negative numbers are not accepted.

### 2.2 Writing (`formatPixel`, `pixel.ts:33-37`)

From RGBA (each channel rounded and clamped 0–255):

- alpha 0 → `""`
- alpha 255 → `#RRGGBB`
- otherwise → `#RRGGBBAA`
- Always **upper case**.

### 2.3 Normalisation (`normalizePixel`, `normalizeFrames`, `pixel.ts:40-59`)

- `""` stays `""`.
- A parseable colour is re-formatted with `formatPixel` (so `#ff00ff` → `#FF00FF`, `rgba(255, 0, 255, 0.5)` → `#FF00FF80`, `rgba(…, 0)` → `""`).
- A string that is not a colour is **kept as is** (`pixel.ts:39-44`). Rendering treats it as empty (`pixel.ts:61-66`; renderer details in Part B).
- In a grid row, any non-string cell becomes `""`. A row that is not an array is left untouched. A frame without a `layers` array, or a layer without a `data` array, is skipped (`pixel.ts:51-58`).
- `normalizeFrames` runs on: project files opened from disk (`persistence.ts:144`), examples (`examples.ts:27`), and every project applied to an editor, including from storage (`usePixelStitch.ts:706`).

### 2.4 Painting with partial opacity (`blendPixel`, `pixel.ts:67-81`)

Brush colour is always `#RRGGBB`; brush opacity 0–1.

- opacity ≥ 1 → result is the brush colour unchanged.
- Brush alpha is quantised first: `a = round(opacity*255)/255`; if 0, the pixel is unchanged.
- Source-over: `outA = a + belowA*(1-a)`; each channel `(src*a + below*belowA*(1-a)) / outA`; written with `formatPixel` (`outA*255`).
- A non-colour `under` counts as empty.

### 2.5 What the old app wrote

The old app stored a half-opaque brush as `rgba(r, g, b, alpha)` strings with alpha as a JS number (e.g. `rgba(255, 0, 255, 0.5)`) (`OLD:src/components/PixelCanvas.tsx:61-68`), and full-opacity paint as the hex the colour picker held (any case). The four bundled examples contain only `""` and `#RRGGBB` (counted: e.g. frayed-frog 68 022 empty, 17 994 `#RRGGBB`, zero rgba). The new app never writes `rgba()`; after normalisation it writes only `""`, `#RRGGBB`, `#RRGGBBAA`.

Compatibility caveat: the old app reads pixels with canvas `fillStyle`, so it should draw `#RRGGBBAA` from new files correctly; this was not tested here (unverified).

---

## 3. The `.tps` project file

### 3.1 Format

- UTF-8 JSON, one `ProjectData` object. Extension `.tps` (also opened: `.json`) (`fileTypes.ts:10-13`).
- Save → Project file writes `JSON.stringify(data, null, 2)` (2-space indent) (`persistence.ts:128`). Bundled examples are minified; whitespace is irrelevant on read.
- Key order as written by the new app: `version, canvasSize, fps, currentFrameIndex, frames, exportSettings?, onionSettings?` (`usePixelStitch.ts:676-686`). Layer key order is whatever the object holds (for new layers `id, name, data, opacity` — `project.ts:14`). Readers must not depend on order.
- MIME used for the blob: `application/json` (`persistence.ts:128`).

### 3.2 Annotated example (16×16 shown as 2 rows for brevity — real grids are full size)

```jsonc
{
  "version": 1,                 // must be exactly the number 1
  "canvasSize": 16,             // board side in pixels; app offers 16/32/64/128
  "fps": 8,                     // playback speed
  "currentFrameIndex": 0,       // frame the editor opens on (clamped to frames.length-1)
  "frames": [                   // at least one
    {
      "id": 1767000000000,      // number, unique among frames
      "layers": [
        {
          "id": 1767000000000,  // number, unique within the frame
          "name": "Layer 1",
          "data": [             // canvasSize rows × canvasSize columns, data[y][x]
            ["", "#FF00FF", "#FF00FF80", "", "..."],
            ["", "", "", "", "..."]
          ],
          "opacity": 1          // 0..1; 0 = hidden
        }
      ]
    }
  ],
  "exportSettings": {           // OPTIONAL — see 3.4
    "png":   { "scale": 4, "whiteBackground": false },
    "sheet": { "scale": 1, "whiteBackground": true }
  },
  "onionSettings": {            // OPTIONAL — see 3.5
    "previous": 2, "next": 0, "strength": 50
  }
}
```

Old-app files additionally have `"visible": true|false` per layer (`OLD:src/types/canvas.ts`), handled as in 1.1.

### 3.3 Validation on open (`isProjectData`, `persistence.ts:18-31`)

A parsed value is accepted only if **all** hold:

1. It is a non-null object.
2. `version === 1` (number, strict).
3. `canvasSize`, `fps`, `currentFrameIndex` are numbers (`typeof === 'number'`; no range, integer or allowed-size check).
4. `frames` is an array with length > 0.

Not checked: frame/layer shape, grid dimensions, `canvasSize ∈ CANVAS_SIZES`, fps range, `currentFrameIndex` range. The same test is used by the old app (`OLD:src/lib/persistence.ts:13-24`), so both apps accept the same files.

After acceptance:

- `normalizeFrames` (2.3) (`persistence.ts:144`).
- On applying to the editor (`usePixelStitch.ts:696-716`): `visible:false → opacity 0`; `exportSettings` cleaned (3.4); `onionSettings` cleaned (3.5); `currentFrameIndex = min(file value, frames.length - 1)` (no lower clamp — a negative value is kept; unverified what the UI does then); current layer index reset to 0; undo history cleared.

Failure handling for Import → Project file (`persistence.ts:138-149`, `Workspace.vue:297-307`):

- Dialog cancelled → nothing, no message.
- File not JSON, or fails `isProjectData` → `openProjectFile` returns null → **nothing happens and no message is shown** (silent).
- The host's open throws (e.g. the file can't be read) → notice `failedToOpenFile` (error).

### 3.4 `exportSettings` (optional)

- Shape: object with any of the keys `png`, `gif`, `sheet`, each `{ scale, whiteBackground }` (`types.ts:61`).
- **When written:** absent until an export window's Export is used for that kind; then that kind's entry is added and kept (`usePixelStitch.ts:122-124`, `:683`, `:692-694`). Only the kinds used appear.
- **Defaults** per kind: `{ scale: 1, whiteBackground: false }` (`exportSettings.ts:8`).
- **Reading one kind** (`exportSettingsFor`, `exportSettings.ts:15-23`): entry missing/not an object → defaults. `scale` must be one of `1,2,4,6,8,10,12,14,16`, else 1. `whiteBackground` is `true` only if exactly `true`.
- **Cleaning on load** (`cleanExportSettings`, `exportSettings.ts:26-34`): not an object → `undefined` (field omitted on next save). For each of the three kinds whose value is truthy, store the sanitised entry. Unknown keys are dropped. If no kind survives → `undefined`.
- The sprite-sheet column count is not stored (`Workspace.vue:235-236`).

### 3.5 `onionSettings` (optional)

- Shape `{ previous, next, strength }`.
- **Defaults** `{ previous: 1, next: 1, strength: 30 }` (`onionSettings.ts:7-9`).
- **When written:** only when the current value differs from the defaults in any field; equal to defaults → the key is omitted (`usePixelStitch.ts:684`, `onionSettings.ts:28-32`).
- **Cleaning on load, field by field** (`onionSettings.ts:19-26`): `previous` and `next` must be integers 0–5; `strength` must be an integer 10–80; any field failing falls back to its default alone. Non-object → all defaults.
- Ghost opacity per side, nearest first: `strength/100 * (count - step) / count` for `step = 0..count-1` (e.g. 3 ghosts at 50 → 50%, 33%, 17%) (`onionSettings.ts:34-41`).
- The old app had its own onion settings (`enabled, previousFrames, nextFrames, opacity`, `OLD:src/types/canvas.ts`) but never wrote them to the file (`OLD:src/lib/persistence.ts:5-11`).

### 3.6 Compatibility both ways

- The old app's `ProjectData` has only the five base fields (`OLD:src/lib/persistence.ts:5-11`); it ignores `exportSettings`/`onionSettings` (`types.ts:58-64` states this intent).
- The old app skips any layer whose `visible` is falsy when drawing (`if (!layer.visible) return`, `OLD:src/components/PixelCanvas.tsx:216`), and its loader adds no default (`OLD:src/pages/Index.tsx:777-790`). The new app does **not** write `visible`. By code reading, a new-app file opened in the old app shows every layer hidden. Not tested in a browser, and it contradicts the "interchangeable" comment at `types.ts:58-60`. If the Godot port wants files the old web app can draw, write `"visible": opacity > 0` as an extra key (harmless to the new app, which deletes it on load). Also note the old app clamps `currentFrameIndex` to ≥ 0 on load (`OLD:src/pages/Index.tsx:778`); the new app does not.
- Old app saved as `project.tps` with filters "Pixel Stitch Project" (`tps`) and "JSON" (`json`) (`OLD:src/lib/persistence.ts:89-101`).

### 3.7 Save → Project file

- Suggested file name: project name with every run of `\ / : * ? " < > |` replaced by a single `-`, trimmed, then `.tps`. Empty result → `pixel-stitch-project.tps` (`persistence.ts:118-123`). Spaces/accents are kept (`Hero walk.tps`, `Dragón.tps` — `tests/desktop/native-file-windows.spec.ts:67`, `:227`).
- Filter: `{ description: t('pixelStitch.files.projectType'), extensions: ['tps','json'] }` — "Pixel Stitch project" / "Proyecto de Pixel Stitch" (`fileTypes.ts:10-13`, `i18n/locales/en.json:515`, test `native-file-windows.spec.ts:227`).
- Contents: the editor's current `toProjectData()` (`Workspace.vue:289`).
- Saved → notice `projectSaved`. Cancelled → nothing, no message (`native-file-windows.spec.ts:73-83`). Write error → `failedToSaveFile` ("Couldn't save the file there. Pick another folder, or check that there's free space.") (`Workspace.vue:287-293`, test `:85-92`).

### 3.8 Import → Project file

- Filter: the project type above (`persistence.ts:139`).
- Opens as a **new project in a new tab**, never over the current one (`Workspace.vue:295-307`).
- Name: file name minus a trailing `.tps` or `.json` (case-insensitive) (`persistence.ts:145`), then cleaned (trim, 40 chars); empty → `suggestName()` (`useToolProjects.ts:106-108`). Example: `dragon-idle.tps` → tab "dragon-idle" (`tests/e2e/pixel-stitch-projects.spec.ts:299-302`).

---

## 4. Storage

### 4.1 Keys

All values are JSON. The host decides where they live (4.4).

| Key | Value | Source |
|---|---|---|
| `pixel-stitch-projects` | `ProjectSummary[]` (the project list / index) | `toolProjects/store.ts:44`, prefix `pixel-stitch` at `persistence.ts:52` |
| `pixel-stitch-project:<id>` | `ProjectData` (same shape as a `.tps` file) | `toolProjects/store.ts:46` |
| `pixel-stitch-workspace` | `Workspace` `{ open: string[], active: string \| null }` | `toolProjects/store.ts:45` |
| `pixel-stitch-kept-colors` | array of 10 entries, `#RRGGBB` (upper case on keep) or `null` | `persistence.ts:13`, `:105-116`, `usePixelStitch.ts:592-596` |
| `pixel-stitch-locale` | `"en" \| "es" \| "ar"` (desktop start-up language; written whenever the language is changed on the start screen) | `locale.ts:7`, `StartScreen.vue:96` |
| `pixel-stitch-project` (legacy) | one `ProjectData` from the build before projects existed; read once, then removed | `persistence.ts:10-12` |
| `pixel-stitch-palette` (legacy) | removed on every load, never read | `persistence.ts:14-16`, `:56` |

Project id format: `<Date.now() base36>-<6 random base36 chars>`, e.g. `m9x2k-ab12cd` (`useToolProjects.ts:5-7`).

### 4.2 Read validation

- Index: must be an array; each entry kept only if `id`, `name` are strings and `canvasSize`, `updatedAt` are numbers (`createdAt` not checked) (`persistence.ts:33-40`, `toolProjects/store.ts:90-93`). Not an array → `null` (treated as first visit, 4.3).
- Workspace: must be an object with an `open` array; non-string ids are dropped; `active` must be a string else `null` (`toolProjects/store.ts:99-106`).
- Project: `isProjectData` (3.3), else `null` (`toolProjects/store.ts:77-80`). A tab whose project fails to load keeps the editor's built-in defaults (32×32, 1 frame, fps 8) (`usePixelStitch.ts:117-121`, `:722-723`).
- Kept colours: must be an array; slot i (0–9) kept only if it is a string matching `^#[0-9a-f]{6}$` i, else `null` (`persistence.ts:105-112`, `project.ts:34-36`).
- Any unreadable/corrupt JSON reads as "nothing stored" (`browserHost.ts:23-31`, `desktopHost.ts:98-106`).

### 4.3 Start-up / restore (`useToolProjects.ts:175-189`, `toolProjects/store.ts:55-59`, `persistence.ts:51-57`)

1. Remove `pixel-stitch-palette`.
2. Load `pixel-stitch-projects`, `pixel-stitch-workspace`, `pixel-stitch-kept-colors`, `pixel-stitch-project` (legacy).
3. Load every project listed in `workspace.open`.
4. If the index exists:
   - `projects = index`.
   - `open = workspace.open` filtered to ids present in the index (order kept).
   - `active = workspace.active` if it is in `open`, else `null` (start screen). When `null`, the "return to" tab is set to the last open tab.
5. If the index does **not** exist (first visit since projects existed): if a valid legacy project exists, add it as a project named `t('pixelStitch.projects.untitled', {n: 1})` ("Untitled 1"), open and active; only if both the project and the index were written, delete the legacy key (`usePixelStitchProjects.ts:23-28`, `useToolProjects.ts:185-186`; test `pixel-stitch-projects.spec.ts:243-261`).
6. Mark ready. Nothing renders until this finishes, so the start screen never flashes before tabs restore (`Tool.vue:15-18`).

The old React app's storage (`localStorage['threadbare-project']`, desktop `autosave.json` in app data — `OLD:src/lib/persistence.ts:3`, `:53-58`) is **not** migrated. Old work moves over only as a `.tps` file.

### 4.4 Persistence triggers and autosave timing

- **Index:** written whenever the project list changes in any way (deep watch) once ready (`useToolProjects.ts:208-210`).
- **Workspace:** written whenever `open` or `active` changes, once ready (`useToolProjects.ts:212-214`).
- **Index or workspace write refused:** counted in `listSaveFailures`, once per run of failures for each of the two (`useToolProjects.ts:191-203`). Pixel Stitch doesn't read it yet, so nothing shows; PatchWorkShop shows its storage notice.
- **Kept colours:** written immediately on change (`usePixelStitch.ts:776-778`).
- **Project data (autosave):** any change to frames (deep), `canvasSize`, `fps`, `currentFrameIndex`, `exportSettings` or `onionSettings` (re)starts a **1000 ms debounce**; when it fires, the full `ProjectData` is written (`usePixelStitch.ts:770-774`, `:757-768`).
  - Note: changing only the current frame triggers a save (and bumps `updatedAt`).
  - Loading a project into a tab is **not** an edit: the timer started by loading is cancelled right after load (`usePixelStitch.ts:731-737`; test `pixel-stitch-projects.spec.ts:156-168`).
  - Closing a tab with a pending save writes it immediately (`usePixelStitch.ts:780-784`; test `:139-145`).
  - Quitting the desktop app flushes every open tab's pending save (`usePixelStitch.ts:786-792`, `persistence.ts:61-82`).
- **After each successful project save** the project's summary gets `updatedAt = now` and `canvasSize = data.canvasSize` (`useToolProjects.ts:167-173`, with `summarize` at `usePixelStitchProjects.ts:22`, wired in `Workspace.vue:35`), which then rewrites the index.
- **Creating / importing a project** writes its `ProjectData` and then the index at once, before its tab opens; the `saved` it reports is true only when both landed, so a project the index left out isn't reported as saved (`useToolProjects.ts:86-97`). An example's first write therefore still contains its old `visible: true` keys until the first edit re-saves it.
- **Save failure notice:** shown once per run of failures, reset by the next successful save. Text depends on storage kind: browser → `storageFull` ("Couldn't save: this browser's storage is full. Save the project as a file, or delete projects you don't need."), disk → `diskSaveFailed` ("Couldn't save to disk. Check that there's free space, or save the project as a file somewhere else.") (`usePixelStitch.ts:743-768`, `persistence.ts:84-87`, `i18n/locales/en.json:485-486`; test `pixel-stitch-projects.spec.ts:306-318`).

---

## 5. Projects and tabs

State: `projects: ProjectSummary[]`, `openIds: string[]`, `activeId: string | null`, plus an in-memory `returnTo` (the tab the start screen was opened from; never stored) (`useToolProjects.ts:47-58`).

| Action | Behaviour | Source |
|---|---|---|
| **suggestName()** | Find the highest N among project names matching the translated pattern `Untitled {n}` exactly (anchored, digits only); return the pattern with N+1. Uses the current language: en "Untitled N", es "Sin título N", ar "بلا عنوان N". Only names in the current language's pattern count. Deleted numbers below the highest are not reused. | `useToolProjects.ts:67-81`; `i18n/locales/{en,es,ar}.json` `pixelStitch.projects.untitled` |
| **create(name, size)** | name trimmed and cut to 40 chars; empty → refused (button disabled). Adds summary `{id, name, canvasSize, createdAt: now, updatedAt: now}` at the **end** of the list, saves an empty project, appends the tab, makes it active, clears `returnTo`. | `useToolProjects.ts:86-103`; test `pixel-stitch-projects.spec.ts:100-104` |
| **importProject(name, data)** | Same as create but with given data; name cleaned, empty → `suggestName()`. Used by Import → Project file, examples, and "open image as new project" (Part B). | `useToolProjects.ts:105-108` |
| **open(id)** (from the start-screen list) | Unknown id → nothing. If not open: load its stored data first, then append to tabs. Make it active. If already open, just switches (no duplicate tab). | `useToolProjects.ts:113-122`; test `:180-187` |
| **activate(id)** | Only if open; make active; clear `returnTo`. | `:124-128` |
| **showStart()** (the "+" button) | If a tab is active: remember it as `returnTo`, set active to null. The "+" button is hidden while the start screen shows. | `:130-134`; `Threadbare/ProjectTabs.vue:202-214` |
| **closeStart()** (× on the "New project" pseudo-tab) | Only if at least one tab is open: go back to `returnTo` if still open, else the last tab. The × is shown only when tabs are open. | `:136-140`; `Threadbare/ProjectTabs.vue:188-199` |
| **close(id)** | Removes the tab only; the project stays in the list and in storage. If it was active, activate the tab now at the same index (right neighbour), else the left neighbour, else none (start screen). Pending autosave is written on close. | `:142-150`; tests `:139-154`, `:170-178` |
| **rename(id, name)** | Trim + 40 chars; empty keeps the old name. Triggered by double-click on a tab or F2; Enter and blur commit, Escape cancels. Rename also activates the tab. | `:152-156`; `Threadbare/ProjectTabs.vue:67-105`, `:121-132`; test `:213-222` |
| **remove(id)** | Close its tab, wait one tick (so the closing editor's final save lands first), delete `pixel-stitch-project:<id>`, drop it from the list. Triggered from the start-screen list by a press-and-hold button (`HoldToConfirm`, default hold 1000 ms). | `:158-165`; `components/HoldToConfirm.vue:16`; `StartScreen.vue:224-228`; test `:224-241` |
| Start-screen list order | Sorted by `updatedAt`, newest first. Each row: size, name, `N×N · edited <relative time>`, an "Open" badge if open. | `useToolProjects.ts:60`; `StartScreen.vue:63-71`, `:191-222` |
| Start-screen name field | Pre-filled with `suggestName()`, focused and selected; recomputed each time the start screen appears (it remounts). Default size 32. | `StartScreen.vue:16-27` |
| Tab keyboard | Arrow Left/Right wrap around, Home/End, each selecting as it moves; F2 renames. | `Threadbare/ProjectTabs.vue:48-65`; test `:201-211` |
| Tab label | Accessible name `"{name}, {N}×{N}"`. | `en.json:523`, size from `PixelStitch/ProjectTabs.vue:11-14`; tests `:79-86` |
| Tab lifetime | Every open tab keeps its editor alive while hidden, so undo history, zoom and selection survive switching. Undo is per tab. | `Tool.vue:27-36`; test `:106-124` |
| No limit on open tabs | The strip scrolls sideways; tab width 120–240 px. | `Threadbare/ProjectTabs.vue:110-116` |

---

## 6. Examples

| id | Name | File | Board | Frames | fps | Opens on frame (0-based `currentFrameIndex`) | Layer name |
|---|---|---|---|---|---|---|---|
| `frayed-frog` | Frayed Frog | `app/assets/pixel-stitch/examples/frayed-frog.tps` | 64 | 21 | 3 | 20 | `FrayedFrog` |
| `bobbin-bat` | Bobbin Bat | `…/bobbin-bat.tps` | 64 | 21 | 3 | 9 | `BobbinBat` |
| `book-worm` | Book Worm | `…/book-worm.tps` | 64 | 21 | 3 | 18 | `BookWorm Portal` |
| `yarn-fairy` | Yarn Fairy | `…/yarn-fairy.tps` | 64 | 21 | 3 | 20 | `Yarn Fairy` |

List and order: `examples.ts:16-21`. Field values measured from the files at this commit (one layer per frame, `opacity: 1`, `visible: true`, pixels only `""`/`#RRGGBB`). These are byte copies of the old app's `public/examples/TPS_*.tps` (`OLD:src/lib/examples.ts:4-9`; byte identity unverified).

Behaviour:

- Opening loads the file, runs `normalizeFrames`, and calls `importProject(example.name, data)`: a **new copy** each time (opening twice gives two projects with the same name), the bundled file is never modified (`StartScreen.vue:44-55`, `examples.ts:25-29`; tests `pixel-stitch-examples.spec.ts:36-53`).
- The editor opens on the file's own `currentFrameIndex` (clamped) (`usePixelStitch.ts:713`).
- While one example loads, all example buttons are disabled and the clicked one shows a spinner (`StartScreen.vue:45-55`, `:258-259`).
- Start-screen placement (UI, Part B): a small "Examples" heading below "Your projects", one ghost button per example with a `size-7` thumbnail and accessible name "Open a copy of {name}" (`StartScreen.vue:249-271`).
- Each example is a 21-frame step-by-step tutorial; every frame has a step caption drawn as pixels in rows 5–9 (measured: the only painted rows above row 12 in the last frame are 5–9). The step names (SHAPE → OUTLINE → CELL SHADING → COLOR SHADING → HIGHLIGHTING → FINAL DETAIL) come from team notes, not the code (unverified here).

Thumbnails (`examples/<id>.png`, RGBA, 1 image pixel = 1 board pixel). Rule (comment in `examples.ts:11-13`; numbers verified by measuring):

1. Take the **last frame**.
2. Ignore rows 0–11 (the caption).
3. Take the bounding box of non-empty pixels in the rest.
4. Make a square canvas of side `max(w, h) + 2`, centre the crop in it (1 px transparent margin on the long side).

Measured: frog bbox 41×35 → 43×43; bat 48×43 → 50×50; worm 54×37 → 56×56; fairy 46×36 → 48×48. The PNGs are static assets made once, not generated at run time.

---

## 7. The host abstraction

What the tool asks of the platform (`host.ts:21-85`):

```
storage:
  kind: 'browser' | 'disk'            -> picks the save-failed wording
  load(keys) -> async                 -> make keys readable synchronously
  read(key) -> JSON value | null
  write(key, value) -> bool           -> false = known not to have landed
  remove(key)
  onWriteFailed(listener(key)) -> unsubscribe   -> late failure of a write that returned true
  flush() -> async bool               -> retry failed keys, wait idle, true if all on disk
  whenIdle() -> async                 -> every queued write/remove has finished
saveFile({ data: bytes, suggestedName, types }) -> async bool   (cancel = false, not an error; throw = write failed)
openFile({ types }) -> async { name, data: bytes } | null       (cancel = null)
openUrl(url) -> async                 (rejects if it could not open)
```

`FileType` = `{ description, extensions (no dot), mimeTypes? }` (`host.ts:9-13`). The four types (`fileTypes.ts`):

| Type | description key (en) | extensions | mime |
|---|---|---|---|
| project | `files.projectType` "Pixel Stitch project" | `tps`, `json` | — |
| png | `files.pngType` "PNG image" | `png` | `image/png` |
| gif | `files.gifType` "GIF animation" | `gif` | `image/gif` |
| image (import) | `files.imageType` "Image" | `png, jpg, jpeg, gif, webp, bmp` | `image/*` |

Descriptions follow the UI language (`fileTypes.ts:3-6`; test `native-file-windows.spec.ts:211-230`).

Suggested names used elsewhere (for reference): `pixel-art-frame-<n>.png` (Save & Submit, n = current frame + 1), `sprite-sheet.png`, `pixel-art-animation.gif` (`Workspace.vue:244`, `:325`; test `native-file-windows.spec.ts:113-136`).

The host is fixed for the run; the web build uses the browser host; the desktop build swaps in the desktop host at start-up if the shell bridge exists (`host.ts:87-103`, `app/desktop/host.client.ts:8-14`). The offline single-HTML build also uses the browser host (`tests/desktop/offline-html.spec.ts:5-7`).

### 7.1 Browser host (web + offline HTML) — `browserHost.ts`

- Storage = `localStorage`, `JSON.stringify` (compact) per key. `load` is a no-op. `write` returns false on exception (quota). `flush` → true, `whenIdle` → resolved, `onWriteFailed` never fires (`browserHost.ts:17-56`).
- `saveFile` → triggers a download with the suggested name; always reports saved (can't detect cancel) (`:58-63`).
- `openFile` → hidden file input with `accept` = mime types + dotted extensions joined by commas (`:4-10`, `:65-68`).
- `openUrl` → `window.open(url, '_blank', 'noopener,noreferrer')`; can't detect a blocked popup (`:70-76`).

### 7.2 Desktop host — `desktopHost.ts` + `src-tauri/src/*.rs`

**Storage (disk), page side** (`desktopHost.ts:28-140`):

- In-memory map key → JSON text. `load(keys)` reads unread keys from disk in one `storage_read` call; a key written meanwhile keeps the newer value; a read error is logged and treated as nothing stored.
- `write` serialises with 2-space indent (so a stored project is a valid `.tps`), updates memory at once, queues the disk write, and returns `false` only if this key's previous disk write failed (`:108-115`).
- Per key, disk operations run one at a time; while one is in flight only the newest pending change waits (older ones are dropped) (`:34-69`).
- A failed disk write adds the key to a failed set and notifies listeners once per run of failures; a successful write clears it (`:47-64`). A failed remove is logged only.
- `flush` re-queues every failed key's current memory value, waits idle, returns `failed.size === 0` (`:129-138`).

**Storage, shell side** (`src-tauri/src/storage.rs`):

- Root: `<app data dir>/storage`, or `$PIXEL_STITCH_DATA_DIR/storage` if that env var is set and non-empty (`storage.rs:71-76`, `main.rs:15-20`, `:38-42`, `:84`). App identifier `org.endlessaccess.pixelstitch` (`tauri.conf.json:6`), e.g. `C:/Users/<u>/AppData/Roaming/org.endlessaccess.pixelstitch/storage` (`storage.rs:303`).
- Key → file (`storage.rs:26-45`):
  - `pixel-stitch-project:<id>` → `storage/projects/<id>.tps` (id must be non-empty, ASCII alphanumeric, `-` or `_`).
  - any other key starting `pixel-stitch-` and made only of ASCII alphanumerics, `-`, `_` → `storage/<key>.json` (e.g. `pixel-stitch-workspace.json`).
  - anything else → error (path traversal refused; tests `storage.rs:212-226`).
- Missing file reads as `None` (`:47-54`). Removing a missing file is fine (`:61-68`).
- Atomic write: write `<file>.tmp` in the same folder, fsync, rename over the target; on Windows a `PermissionDenied` rename is retried up to 5 times, 40 ms apart; on failure the temp file is deleted (`:78-120`). A leftover `.tmp` from a crash is ignored and replaced (`:246-257`).
- All three commands run off the main thread (`:122-150`). Large data is fine (30 × 128² × 4 frames × 2 layers, >30 MB, test `:270-299`).

**Save / Open windows** (`src-tauri/src/files.rs`):

- The page never sees a path. `save_dialog(suggestedName, types)` shows the native Save window (parented to the app window, one filter per type) and remembers the chosen path; returns whether one was chosen. `write_saved_file(raw bytes)` writes them atomically to that path and forgets it (`files.rs:64-103`).
- If the chosen name has no extension, the first extension of the first filter is appended; a name with any extension (even `v1.2`) is kept (`files.rs:38-50`, tests `:149-165`).
- `open_dialog(types)` shows the Open window, remembers the path, returns the file **name** only (or null on cancel). `read_opened_file()` returns its bytes and forgets the path (`files.rs:105-135`). The page sets the blob MIME from the extension (`desktopHost.ts:146-159`).
- A write/read without a preceding dialog errors (`files.rs:97`, `:127`).

**Open URL** (`src-tauri/src/links.rs`):

- Allowlist is exactly `https://studio.endlessstudios.com` (string equality; no path, no `http`, no subdomains) (`links.rs:12-17`, tests `:70-83`). Anything else → error.
- Opener: Windows `rundll32.exe url.dll,FileProtocolHandler <url>`, macOS `open`, Linux `xdg-open`; a non-zero exit is an error (`links.rs:19-64`).
- Used by Save & Submit: after the PNG of the current frame is saved (×1, transparent, `pixel-art-frame-<n>.png`), open Studio and show `submit.notice`; if opening fails show `submit.openFailed`; a cancelled Save opens nothing (`Workspace.vue:309-339`).

**Close confirmation** (`src-tauri/src/close.rs`, `app/desktop/QuitPrompt.vue`):

1. Window close is intercepted. If a request is already pending, the click is ignored (`close.rs:52-61`, `:33-41`).
2. Shell calls the page's handler (or quits at once if the page has none) (`close.rs:18-21`, `:62-69`).
3. Page answers `quit_held` immediately, then runs `saveEverything()`: flush every tab's pending autosave, wait a tick (index write), then `storage.flush()` (`QuitPrompt.vue:21-40`, `persistence.ts:71-82`).
4. All saved → `quit`. Otherwise a modal: title `desktop.quit.title`, body = `diskSaveFailed` text + `desktop.quit.body`, buttons "Stay" (close modal) and "Quit" (error colour; quits anyway). Dismissing = stay (`QuitPrompt.vue:55-89`).
5. If the page does not answer within **10 s**, the shell quits anyway; a held request disables that deadline (`close.rs:13-16`, `:71-77`, `:86-93`).

**Other desktop rules** (`main.rs`, `tauri.conf.json`):

- Single instance: a second launch focuses the running window (`main.rs:57-65`).
- Window: title "Pixel Stitch", 1280×800 default, minimum 970×640 logical px, centred; size/position/maximised remembered (`.window-state.json`) and the window shown only after restore (`tauri.conf.json:13-24`, `main.rs:22-37`, `:45-53`).
- Release builds disable reload/find/print browser keys and the web engine's context menu; editing keys still reach the tool (`main.rs:119-168`).
- CSP keeps the window to the bundle; no network (`tauri.conf.json:25-39`; test `tests/desktop/offline.spec.ts:49-57`).
- Desktop start-up language: stored `pixel-stitch-locale` if valid, else system language starting `es` → es, `ar` → ar, else en (`locale.ts:13-27`).

---

## 8. Godot mapping notes

Suggestions for a Godot 4.7 editor plugin (GL Compatibility). Keep `.tps` JSON as the interchange format; anything Godot-native is internal.

**Data model**

- In memory, store each layer as an `Image` (`Image.create_empty(size, size, false, Image.FORMAT_RGBA8)`) rather than a 2D array of strings; it is faster to paint, blend and draw (`ImageTexture.update()`). Convert at load/save time only.
- Keep `id` as `int` (64-bit, holds `Date.now()`-style values). Generate new ids with `int(Time.get_unix_time_from_system() * 1000)` to match.
- A `Resource` subclass (`PixelStitchProject` with `Array[Frame]`, `Frame` with `Array[Layer]`) is fine for in-editor state, but do not save `.tres` as the user-facing format; `.tps` must round-trip.

**Pixel strings**

- Parse with a `RegEx` ported from 2.1. `#RRGGBB`/`#RRGGBBAA` map to `Color.from_rgba8(...)`. Note `Color.html()` accepts `#RRGGBBAA` with alpha last, which matches; but it also accepts forms the app rejects (`#RGB`, named colours), so use the regex as the gate.
- Write with 2.2: alpha 0 → `""`; 255 → `#RRGGBB`; else `#RRGGBBAA`; upper case. `Color.to_html(true)` gives lower case `rrggbbaa` without `#` — prefix `#`, `.to_upper()`, and strip `FF` alpha yourself. Use 8-bit channels (`Color.r8` etc.) to avoid float rounding drift.
- Non-colour strings must survive a load/save round trip unchanged (2.3). With an `Image` store that is lost; if exact round-trip matters, keep a sparse `Dictionary` of `(x,y) → original string` for cells that failed to parse, or accept the loss and say so.

**`.tps` read/write**

- `FileAccess.get_file_as_string(path)` + `JSON.parse_string()` (returns `null` on bad JSON). Godot parses all JSON numbers as `float`: `version == 1` works, but convert ids and integers with `int()` and check `typeof(v) in [TYPE_INT, TYPE_FLOAT]` for "is a number".
- Write with `JSON.stringify(data, "  ")` (2-space indent) through `FileAccess.open(path, FileAccess.WRITE)`. Emit keys in the order of 3.1 (Godot `Dictionary` keeps insertion order). Write integer values as ints so the file shows `8`, not `8.0` (`JSON.stringify` prints whole floats as `8.0` in some versions — unverified for 4.7; test it, since other readers expect integers).
- Atomic write like the shell: write `<file>.tmp`, then `DirAccess.rename_absolute(tmp, path)` (retry on Windows if it fails, 5 × 40 ms).
- Omit `exportSettings` until an export kind is used; omit `onionSettings` when equal to defaults. Consider also writing `"visible": opacity > 0` on layers for old-app compatibility (3.6).

**Storage**

- Mirror the desktop layout under `user://pixel-stitch/` (or `EditorInterface.get_editor_paths().get_data_dir()` for editor-wide data, or the project's own folder if work should live with the Threadbare repo — a product decision, unverified which is wanted):
  - `projects/<id>.tps`
  - `pixel-stitch-projects.json`, `pixel-stitch-workspace.json`, `pixel-stitch-kept-colors.json`, `pixel-stitch-locale.json`.
- Godot file I/O is synchronous, so the host's `load`/memory cache/queue machinery is unnecessary; keep the same semantics (write returns success; failure notice once per run of failures).
- Autosave: a one-shot `Timer` (`wait_time = 1.0`, restarted on every change). Flush pending saves on tab close, on `_exit_tree()`, and on `EditorPlugin._save_external_data()` / `_apply_changes()` so Godot's own save and quit also write.
- Close confirmation: an editor plugin can't block editor quit the way the shell does. Save synchronously on `_exit_tree`/`NOTIFICATION_WM_CLOSE_REQUEST`; if a write fails, the best available is an `AcceptDialog` warning before or a log after (unverified that Godot lets a plugin cancel editor quit).
- Migration: the new app's localStorage/desktop storage is not reachable from Godot. Offer import from `.tps` and, optionally, a one-time import of every `*.tps` in the desktop storage folder (`%APPDATA%/org.endlessaccess.pixelstitch/storage/projects/`) — names are not in those files, they are in `pixel-stitch-projects.json` next to them.

**Host functions**

- Save/Open windows: `EditorFileDialog` (`FILE_MODE_SAVE_FILE` / `FILE_MODE_OPEN_FILE`, `ACCESS_FILESYSTEM`), filters as `"*.tps, *.json ; Pixel Stitch project"`. Set `current_file` to the suggested name. Append the first filter's extension when the typed name has none (7.2).
- Open URL: `OS.shell_open("https://studio.endlessstudios.com")`, keeping the exact allowlist check before calling.
- Image import (Part B): `Image.load_from_file()` handles png/jpg/webp/bmp; GIF import is not built into Godot (unverified for 4.7) — needs an addon or drop GIF from the filter.

**Projects & tabs**

- `TabBar` for open tabs (`tab_close_display_policy = CLOSE_BUTTON_SHOW_ALWAYS`, double-click → `LineEdit` rename). Keep one editor node per open tab alive (hide inactive ones) so undo/zoom survive switching.
- Port `suggestName` with the translated pattern from `tr()`; keep the "highest N + 1" rule and the 40-character limit (`LineEdit.max_length = 40`).
- Examples: ship the four `.tps` files and PNG thumbnails inside the addon (`res://addons/pixel_stitch/examples/`); open as copies via the same import path.
