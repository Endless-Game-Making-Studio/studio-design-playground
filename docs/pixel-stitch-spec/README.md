# Pixel Stitch: rebuild spec for the Godot plugin

This folder (`docs/pixel-stitch-spec/`) describes Pixel Stitch exactly as it works today, so it can be rebuilt as a Godot 4.7 editor plugin for Threadbare (Threadbare runs Godot 4.7 with the GL Compatibility renderer).

The source of truth is the Nuxt app in `Endless-Game-Making-Studio/studio-design-playground`, branch `main`, commit `98877bc`. The live version is at `/make/pixel-stitch` on the studio site. Rules in these files cite that code as `path:line`. You don't need to read the Vue code to rebuild the tool, but the citations are there if a rule is unclear.

## Reading order

1. `04-shell-look-text.md`: what the tool looks like. Start screen, project tabs, the Threadbare look (colours, stitched edges, shadows, fonts), icons, layout, languages, accessibility.
2. `01-data-files-projects.md`: the data model, pixel formats, the `.tps` project file, storage, autosave, projects and tabs, the four examples, and the platform layer (files, links, closing).
3. `02-editor-canvas-tools.md`: the canvas and every tool, colours and opacity, selection and clipboard, undo/redo, onion-skin drawing, zoom and pan, and every keyboard shortcut.
4. `03-workspace-animation-import-export.md`: the editor layout and menus, layers, frames and playback, onion-skin controls, PNG/GIF/sprite sheet export, sprite sheet and image import, Save & Submit, and the notices.
5. `05-acceptance-checklist.md`: 166 checks taken from the automated tests, with the exact values they assert. Use it to prove the Godot version behaves the same. It also lists which web/desktop-only behaviours don't apply in Godot.

Each file ends with a "Godot mapping notes" section suggesting Godot 4 equivalents. The files refer to each other as Parts A to E: A is `01`, B is `02`, C is `03`, D is `04` and E is `05`.

## Other files

| Path | What it is |
|---|---|
| `strings.csv` | Every Pixel Stitch string in English, Spanish and Arabic (239 keys). The header is `keys,en,es,ar`, so Godot imports it as a translation CSV. Two keys use a `one \| other` plural form; see `04-shell-look-text.md`. |
| `screens/` | Screenshots of the web version at 1440×900: start screen (empty, with projects, in Arabic), the editor (empty project, an example open, in Arabic), the Save and Import menus, the three export windows, the timeline open, and onion skin on. |
| `assets/icons/` | The 11 animated pixel icons (SVG sprite sheets, 200 ms per frame). Frame counts and uses are in `04-shell-look-text.md`. |
| `assets/threadbare/` | The knit background tile and the thread graphic, with `ATTRIBUTION.md`. |
| `assets/examples/` | The four example projects (`.tps`) and their start-screen thumbnails. |

Fonts are not included. All four are on Google Fonts under the SIL Open Font License: Jersey 25 (titles and labels), Inter (body text), and, for Arabic only, Changa (SemiBold) and Noto Sans Arabic.

## Decisions for the Godot version

The web app has behaviours that don't carry over directly. Decide these before building:

1. **Where projects live.** The web app keeps them in browser storage and the desktop app in its app-data folder. In Godot this could be `user://` or a folder inside the Threadbare project.
2. **Language.** Follow the Godot editor's language, or keep the tool's own language menu.
3. **Save & Submit to Endless Studios.** Keep it (it saves a ×1 PNG and opens `https://studio.endlessstudios.com`) or drop it from the plugin.
4. **Undo.** The tool keeps its own 10-step history covering drawing, layers and frames. Godot's `EditorUndoRedoManager` works differently.
5. **GIF.** Godot has no GIF writer, so export needs an encoder (options in `03-workspace-animation-import-export.md`). Godot also can't read GIFs, so GIF either leaves the image-import list or needs a decoder.
6. **Keyboard shortcuts.** Some clash with the Godot editor's own (listed in `02-editor-canvas-tools.md`).

## Known quirks in today's app

These were found while writing the spec. None has been fixed. Decide whether to copy each one or fix it:

- Ctrl/Cmd+Shift+Z probably doesn't redo (Ctrl/Cmd+Y does). Unverified on a real keyboard.
- Esc always shows "Selection cancelled", even with nothing selected.
- Esc and Ctrl+Z also fire while typing in a text field.
- Arrow keys in the colour square only change saturation, never brightness.
- Alpha 128 is treated differently: empty on image import, opaque in GIF export.
- Opening a broken or unrelated project file does nothing and shows no message.
- The original app (`endlessm/threadbare-pixelstitch`) would show every layer of a file saved by the new app as hidden, because the new app doesn't write `visible`. Writing `"visible": opacity > 0` keeps both apps compatible.
- There is no "duplicate layer" action, only "duplicate frame".

Anything the spec couldn't confirm from the code is marked **unverified** in place.

## Using this spec from the Godot repo

The spec lives in this repo, but the port is built in the Threadbare repo, so a coding agent working there won't find it on its own. Do one of these in the Threadbare repo:

1. **Copy the folder in (recommended).** Copy `docs/pixel-stitch-spec/` into the Godot repo, for example as `docs/pixel-stitch-spec/`. The agent can then read the files, screenshots and example projects locally, and the copy stays pinned to the version you ported.
2. **Point to it online.** The repo is public, so an agent with web access can read the files at <https://github.com/Endless-Game-Making-Studio/studio-design-playground/tree/main/docs/pixel-stitch-spec>.

Then add this to the Threadbare repo's `AGENTS.md` (or `CLAUDE.md`, whichever its agent reads), adjusting the path:

```markdown
## Pixel Stitch plugin

The Pixel Stitch editor plugin is a port of the web app in
Endless-Game-Making-Studio/studio-design-playground. Its full spec is in
`docs/pixel-stitch-spec/`: read `docs/pixel-stitch-spec/README.md` first, and
follow its reading order. Match the spec exactly unless README.md's
"Decisions for the Godot version" says otherwise. Use
`docs/pixel-stitch-spec/05-acceptance-checklist.md` to check the result, and
`docs/pixel-stitch-spec/strings.csv` for every user-facing string (en, es, ar).
```
