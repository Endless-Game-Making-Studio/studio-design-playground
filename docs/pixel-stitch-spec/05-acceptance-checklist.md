# Part E: Acceptance checklist

Source: `apps/studio-new` at `main` 98877bc. Every item below comes from an automated test in `tests/e2e/` (web, and also run against the desktop bundle), `tests/desktop/` (desktop bundle with a fake shell, plus the offline HTML), or `tests/shell/` (the real Windows app). References are `file:line`, where the line is the test's first line or the assertion that holds the value.

How to read this:

- Each item is one manual check: **Given** a starting state, **when** you do something, **then** you see exactly this. Values in `code` are what the test asserts.
- "inferred" marks anything the test implies but doesn't assert directly. Don't treat it as a hard requirement without checking the web app.
- Names in quotes are the accessible names the tests use (button labels, tooltips, field labels). In Godot they become the visible label or the tooltip. Keep the English text the same so the checklist stays usable.
- "Stored" means the app's own project storage. On the web that's `localStorage` (`pixel-stitch-projects` index, `pixel-stitch-project:<id>` per project); on desktop it's files (see 18.x). In Godot it's wherever the plugin keeps projects; the shape of the stored `.tps` JSON must match.
- Default colour is magenta `#FF00FF`. Unless an item says otherwise, a "new project" is made from the start screen with the default name and the default 32×32 size.

Section 1 = the checklist (numbered). Section 2 = web/desktop/offline-only behaviour and whether it applies in Godot. Section 3 = what the release checklist asks for that no test covers.

---

## 1. Checklist

### 1.1 Projects & tabs

1. **Given** nothing stored, **when** the tool opens, **then** the start screen shows the heading "New project", the Name field holds `Untitled 1`, the project list says `No projects yet.`, and there is no "New project" button. `tests/e2e/pixel-stitch-projects.spec.ts:64`
2. **Given** the start screen, **when** you press "Create project" without touching anything, **then** a tab `Untitled 1` opens and is selected. `pixel-stitch-projects.spec.ts:71`
3. **Given** one project open, **when** you press "New project", **then** the start screen shows again with Name `Untitled 2`, and the "New project" button is not shown on it. `pixel-stitch-projects.spec.ts:74-76`
4. **Given** the start screen, **when** you leave the size alone, **then** the board is 32×32 (the import window calls the open board "this 32 × 32 board"; the stored project has `canvasSize: 32`). `pixel-stitch-import-size.spec.ts:81`, `tests/desktop/native-file-windows.spec.ts:70`
5. **Given** the start screen, **when** you create one project at each size option `16×16`, `32×32`, `64×64`, `128×128`, **then** four tabs exist and each tab's name reads `<name>, <size>×<size>` (e.g. `Board 64, 64×64`). `pixel-stitch-projects.spec.ts:79`
6. **Given** the Name field holds only spaces, **then** "Create project" is disabled. `pixel-stitch-projects.spec.ts:100`
7. **Given** the start screen, then one tab, then the start screen again, **then** the tab strip never scrolls vertically at any of those points. `pixel-stitch-projects.spec.ts:88`
8. **Given** nothing open, **then** the tab strip shows one tab whose text is `New project` (the start screen's own tab). `pixel-stitch-projects.spec.ts:273`
9. **Given** a tab, **then** its visible text is the board size then the name, e.g. `32Alpha` (a size badge and the name). `pixel-stitch-projects.spec.ts:197`
10. **Given** project "Hero" with a stroke, **when** you create "Coin", **then** Coin's board is empty and Coin's "Undo" is disabled. **When** you press Ctrl+Z in Coin and switch back to Hero, **then** Hero still shows its stroke; Ctrl+Z in Hero removes it; Coin's stored pixel count stays `0`. `pixel-stitch-projects.spec.ts:106`
11. **Given** "Keeper" with a stroke, **when** you close its tab straight away (inside the 1 s autosave delay), **then** the stroke is already stored; since it was the last tab, the start screen ("New project" heading) shows with `1` tab. **When** you press "Open Keeper", **then** its tab is selected and the stroke is on the board. `pixel-stitch-projects.spec.ts:139`
12. **Given** a project closed and reopened without edits, **when** 1.5 s pass, **then** its `updatedAt` in the project index is unchanged (opening is not editing). `pixel-stitch-projects.spec.ts:156`
13. **Given** tabs One, Two, Three with Two selected, **when** you close Two ("Close Two"), **then** Three is selected (the right-hand neighbour). `pixel-stitch-projects.spec.ts:170`
14. **Given** "Solo" open and the start screen showing, **when** you press "Switch to Solo" on its list entry, **then** there is still `1` tab and Solo is selected (no second copy). `pixel-stitch-projects.spec.ts:180`
15. **Given** tabs Alpha, Beta, Gamma with Beta selected, **when** the tool is reloaded (Godot: plugin reloaded / editor restarted), **then** the tabs read `32Alpha`, `32Beta`, `32Gamma` in that order and Beta is selected. `pixel-stitch-projects.spec.ts:189`
16. **Given** tabs Left, Right with focus on Right, **when** you press ArrowLeft, **then** Left is selected and focused; ArrowLeft again moves focus to Right (wraps around). `pixel-stitch-projects.spec.ts:201`
17. **Given** tab "Draft", **when** you double-click the tab, type `Final sprite` in the "Project name" field and press Enter, **then** the tab reads "Final sprite" and the stored index holds that name. `pixel-stitch-projects.spec.ts:213`
18. **Given** "Doomed" and "Survivor" open and the start screen showing, **when** you press and hold "Delete Doomed" for 1.5 s and release, **then** Doomed's tab and list entry are gone, Survivor's tab remains, Doomed's stored document is gone, and exactly `1` project document remains in storage. (The hold time is what the test uses; the exact threshold isn't asserted.) `pixel-stitch-projects.spec.ts:224`
18a. **Given** "Kept" saved and the start screen showing, **when** you click "Delete Kept" (or focus it and tap Space), **then** a bubble says `Hold to delete`, the button's live region says `Hold to delete`, focus stays on the button, the bubble is gone within 4 s, and Kept's tab and stored document remain. A full hold afterwards still deletes it. `pixel-stitch-projects.spec.ts:256`
19. **Given** an open project "Hero walk", **when** you choose Save → Project, **then** the file is named `Hero walk.tps`. `pixel-stitch-projects.spec.ts:276`
20. **Given** an open project, **when** you choose Import → Project and pick `dragon-idle.tps` (a 64×64 file), **then** a new tab `dragon-idle, 64×64` opens and is selected, and the previous tab is still there. `pixel-stitch-projects.spec.ts:294-303`
21. **Given** storage that refuses writes for the project, **when** you draw, **then** the notice `Couldn't save: this browser's storage is full.` shows. (Web wording; see 2.x for the desktop/Godot equivalent.) `pixel-stitch-projects.spec.ts:306`

### 1.2 Start screen (examples, language, version)

22. **Given** the start screen, **then** an "Examples" heading lists four entries, each a button "Open a copy of <name>": `Frayed Frog`, `Bobbin Bat`, `Book Worm`, `Yarn Fairy`. `tests/e2e/pixel-stitch-examples.spec.ts:27`
23. **When** you press "Open a copy of Bobbin Bat", **then** a tab "Bobbin Bat" opens selected; the stored project is `1` copy, `canvasSize: 64`, `21` frames, and its first frame has more than `100` painted pixels. `pixel-stitch-examples.spec.ts:36`
24. **When** you open "Yarn Fairy", go back to the start screen and open it again, **then** there are `2` "Yarn Fairy" tabs and `2` separate stored projects with that name. `pixel-stitch-examples.spec.ts:45`
25. **Given** the web build, **then** the start screen has no "Language" control and no `Version x.y.z` text (on the web the language lives in the platform's account menu). `tests/e2e/web-pixel-stitch-start-screen.spec.ts:9`
26. **Given** the desktop build with an English system, **then** the start screen shows a "Language" dropdown reading `English` and the text `Version <package.json version>`. `tests/desktop/language-and-version.spec.ts:34`, `:75`

### 1.3 Drawing tools

No test covers the pencil's stroke shape, the fill, line or shape tools, mirror, or brush size beyond what is listed here. Those belong to the feature parts of this spec, not to this checklist.

27. **Given** a new project, **when** you click the board, **then** a pixel is painted in `#FF00FF` and stored. `pixel-stitch-projects.spec.ts:106`, `:52-61`
28. **Given** the pencil, **when** the pointer is over the board, **then** the brush cursor is filled with the current colour (`rgb(255, 0, 255)` by default). **When** you pick "Eraser" and hover, **then** the cursor is hollow (fill `rgba(0, 0, 0, 0)`). `pixel-stitch-projects.spec.ts:126`
29. **Given** pixels `#E7616180` at (5,5) and `#4697AC` at (6,6), **when** you pick "Eyedropper" and click (5,5), **then** the colour code reads `#E76161` and Brush opacity is `50`; clicking (6,6) gives `#4697AC` and `100`. `tests/e2e/pixel-stitch-opacity.spec.ts:133`
30. **Given** a 32×32 board, **when** you click 11 different pixels in row 0, one click each, **then** each click is one undo step (see 1.6 item 64). `tests/e2e/pixel-stitch-undo.spec.ts:304`

### 1.4 Colours & opacity

Colour block

31. **Given** a new project, **then** the "Colour code" field reads `#FF00FF`. **When** you type `#46` (half a code), **then** the current colour stays `rgb(255, 0, 255)`. **When** you type `4697ac` and press Enter, **then** the current colour is `rgb(70, 151, 172)`, the field reads `#4697AC` (uppercase, with `#`), and a painted pixel is `rgb(70, 151, 172)`. `tests/e2e/pixel-stitch-colours.spec.ts:55`
32. **Given** colour `#4697AC`, **when** you type `#12345g`, **then** the field is marked invalid and the colour stays `#4697AC`; Enter puts `#4697AC` back and clears the mark. **When** you type `#46` and move focus to the Hue slider, **then** the field reads `#4697AC` again, not invalid, and painting uses `#4697AC`. `pixel-stitch-colours.spec.ts:69`
33. **Given** the "Loom Colourways" palette, **then** it has `40` cells: 10 colours × 4 tones, in `4` rows of `10`. Rows run light to dark: Highlight (60% of the way to white), Colour, Shade 1 (70% of the colour), Shade 2 (45%). The first column is `#B5D5DE` Highlight, `#4697AC` Colour, `#316A78` Shade 1, `#20444D` Shade 2. Each cell is named `<code>, <tone>`, e.g. `#B5D5DE, Highlight`. `pixel-stitch-colours.spec.ts:89-96`, `:106-107`
34. **When** you click `#B5D5DE, Highlight`, **then** the code reads `#B5D5DE`, that cell shows as pressed, and a painted pixel is `rgb(181, 213, 222)`. `pixel-stitch-colours.spec.ts:98`
35. Other palette colours the tests name: `#43B566` (Colour row, column 2) and `#A5895D` (Colour row, last column). The other seven Colour values are not asserted. `pixel-stitch-colours.spec.ts:117`, `:119`
36. **Given** focus on the Brush opacity slider, **when** you press Tab, **then** focus is on `#B5D5DE, Highlight` (the palette is one Tab stop). ArrowDown then ArrowRight → `#43B566, Colour`; End → `#A5895D, Colour`; Home then ArrowDown → `#316A78, Shade 1`. Moving does not pick: the code still reads `#FF00FF`. Enter picks: code `#316A78`. `pixel-stitch-colours.spec.ts:104-125`
37. **Given** focus in the palette, **when** you press Tab, **then** focus is on kept square 1; Shift+Tab returns to the tone in hand (`#316A78, Shade 1`). `pixel-stitch-colours.spec.ts:128-131`
38. **Given** a new project, **then** the "Current colour" swatch is named `Current colour #FF00FF, drag to keep it`; after typing `#4697AC`, `Current colour #4697AC, drag to keep it`. `pixel-stitch-colours.spec.ts:161`

Kept colours (the 10 squares, "Kept colours")

39. **Given** a fresh start, **then** there are `10` kept squares, all empty and each named `Keep current colour here`. `pixel-stitch-colours.spec.ts:169-171`
40. **When** you set `#4697AC` and click empty square 1, **then** it holds `#4697AC`. Setting `#E76161` doesn't change it. Clicking the square then picks `#4697AC` again. `pixel-stitch-colours.spec.ts:169`
41. **When** you drag the current colour (`#43B566`) onto square 3, **then** square 3 holds `#43B566`; dragging `#924159` onto the same square replaces it, and only one square is filled. `pixel-stitch-colours.spec.ts:183`
42. **Given** square 1 holds `#4697AC` (its description mentions `Shift+click`), **when** the current colour is `#E76161` and you Shift+click it, **then** the square holds `#E76161` and the current colour stays `#E76161`. A plain click later picks `#E76161` back. `pixel-stitch-colours.spec.ts:196`
43. **Given** a filled square 2 focused, **when** you press Shift+Enter, **then** it takes the current colour (`#924159`). `pixel-stitch-colours.spec.ts:213`
44. **Given** a filled square and a touch press, **when** the finger is held 700 ms then lifted, **then** the square takes the current colour (`#A5895D`) and the tap that follows doesn't pick it back. A short tap still picks. (Touch only; see 2.x.) `pixel-stitch-colours.spec.ts:225`
45. **Given** square 4 holds `#4697AC`, **when** you Tab from Brush opacity twice, **then** focus lands on square 4 (the square holding the colour in hand). ArrowRight → square 5; End → square 10; Home → square 1; ArrowLeft at square 1 stays there (no wrap). Space on the empty square 1 keeps the current colour there (`#4697AC`). Tab leaves the row. `pixel-stitch-colours.spec.ts:134`
46. **Given** square 5 holds `#A5895D`, **when** the tool reloads, **then** square 5 still holds it, and the stored project does not contain `#A5895D` (kept colours live outside projects; global to the tool, inferred). `pixel-stitch-colours.spec.ts:251`
47. **Given** an old-version palette stored under `pixel-stitch-palette` (`#123456`, `#654321`, `#ABCDEF`), **when** the tool loads, **then** all 10 squares are empty, no `#123456` button exists, and the old key is deleted, even before any project exists. (Web storage migration; see 2.x.) `pixel-stitch-colours.spec.ts:269`, `pixel-stitch-projects.spec.ts:263`

Brush opacity

48. **Given** a new project, **then** "Brush opacity" is `100`, its readout says `100%`, and the current-colour swatch has no checkerboard. `pixel-stitch-opacity.spec.ts:101-103`
49. **Given** colour `#E76161` and opacity set to `50`, **then** the readout says `50%`, the code field still reads `#E76161` (opacity is the brush's, not the colour's), and the swatch shows the colour over a checkerboard. `pixel-stitch-opacity.spec.ts:109-115`
50. **Given** `#4697AC` at (2,2), **when** one drag at 50% `#E76161` goes (1,2) → (4,2) → back to (1,2), **then** row 2 columns 0–5 store `''`, `#E7616180`, `#977C86`, `#E7616180`, `#E7616180`, `''`. Each pixel mixes once per stroke even when crossed twice; `#977C86` is red at 128/255 over teal (source-over, rounded). `pixel-stitch-opacity.spec.ts:117-120`
51. **When** a second 50% stroke covers (1,2), **then** it stores `#E76161C0` (mixes over the first). Two Ctrl+Z bring row 2 back to `''`, `''`, `#4697AC`, `''`, `''`, `''`. `pixel-stitch-opacity.spec.ts:122-130`
52. Half-opaque pixels are stored as `#RRGGBBAA`, solid ones as `#RRGGBB` (uppercase). `pixel-stitch-opacity.spec.ts:120`, `:160`

### 1.5 Selection & clipboard

No automated test covers selection, copy, cut or paste. The only mention is the release checklist: "Ctrl+C / Ctrl+V still copy and paste a selection" (Section 3, item S-5).

### 1.6 Undo/redo

53. **Given** a new project, **when** you add a layer, **then** the layer list reads `Layer 1`, `Layer 2`; Ctrl+Z → `Layer 1`; Ctrl+Y → `Layer 1`, `Layer 2`. `pixel-stitch-undo.spec.ts:112`
54. **Given** a pixel at (2,2) on Layer 1 and at (10,10) on Layer 2, **when** you delete Layer 1, **then** only `Layer 2` remains and (2,2) is empty. Ctrl+Z brings back `Layer 1`, `Layer 2` with (2,2) painted. Another Ctrl+Z removes Layer 2's stroke at (10,10) and leaves (2,2); hiding Layer 1 then empties (2,2), proving the pixel lives on Layer 1. `pixel-stitch-undo.spec.ts:124`
55. **Given** Layers 1–3 with a pixel at (4,4) on Layer 2, **when** you delete Layer 2, **then** (4,4) clears. Ctrl+Z → `Layer 1`, `Layer 2`, `Layer 3` with (4,4) back. Ctrl+Y → `Layer 1`, `Layer 3` with (4,4) gone. `pixel-stitch-undo.spec.ts:146`
56. **Given** Layers 1–2, **when** you focus "Reorder Layer 2" and press ArrowUp, **then** the list reads `Layer 2`, `Layer 1`; Ctrl+Z → `Layer 1`, `Layer 2`; Ctrl+Y → `Layer 2`, `Layer 1`. `pixel-stitch-undo.spec.ts:165`
57. **Given** Layers 1–3, **when** you drag Layer 1's grip down past Layer 3 in one drag (pausing 600 ms halfway), **then** the list reads `Layer 2`, `Layer 3`, `Layer 1`, and one Ctrl+Z restores `Layer 1`, `Layer 2`, `Layer 3`. A whole drag is one step. `pixel-stitch-undo.spec.ts:179`
58. **Given** Layer 2 added, Layer 1 selected, then Layer 3 added, **when** you Ctrl+Z, **then** the list reads `Layer 1`, `Layer 2` and the next stroke lands on Layer 1 (selection goes back to what it was before the change). `pixel-stitch-undo.spec.ts:208`
59. **Given** Layer 2 added then renamed to `Sky`, **when** you Ctrl+Z once, **then** the list reads `Layer 1` (rename is not its own step); Ctrl+Y → `Layer 1`, `Sky`. `pixel-stitch-undo.spec.ts:224`
60. **Given** a pixel at (3,3) on frame 1, **when** you duplicate frame 1 then add a new frame, **then** there are `3` frames and the board (new empty frame) has no pixel at (3,3). Ctrl+Z → `2` frames, board shows the duplicate with (3,3). Ctrl+Z → `1` frame. Ctrl+Y → `2` frames, thumbnail 2 painted. Ctrl+Y → `3`. `pixel-stitch-undo.spec.ts:238`
61. **Given** frame 1 with (3,3) and frame 2 with (8,8), **when** you delete frame 2, **then** the board shows frame 1. Ctrl+Z → `2` frames and the board shows frame 2 ((8,8) painted, (3,3) not). Ctrl+Y → `1` frame showing (3,3). `pixel-stitch-undo.spec.ts:264`
62. **Given** frame 1 painted and frame 2 empty, **when** you drag frame 2's tile onto frame 1, **then** tile 2 is the painted one and tile 1 is empty. Ctrl+Z swaps them back; Ctrl+Y swaps again. `pixel-stitch-undo.spec.ts:285`
63. **Given** a pixel painted and autosaved, **when** you add a layer and then undo it, **then** the stored project text is identical to before the add. `pixel-stitch-undo.spec.ts:323`
64. **Given** 11 single-pixel strokes at (0..10, 0), **when** you press Ctrl+Z 10 times, **then** "Undo" is disabled, (1,0) is empty and (0,0) is still painted: drawing history keeps 10 steps. Ctrl+Shift+Z redoes (1,0); the "Redo" button redoes (2,0); the "Undo" button undoes (2,0). `pixel-stitch-undo.spec.ts:304`
65. **Given** any layer or frame change, **then** the notice line says what happened: add a layer → `Layer added`; Ctrl+Z → `Undo: add layer`; Ctrl+Y → `Redo: add layer`. After deleting a frame: Ctrl+Z → `Undo: delete frame`; Ctrl+Y → `Redo: delete frame`. `pixel-stitch-undo.spec.ts:335`
66. Shortcuts: Ctrl+Z undo; Ctrl+Y and Ctrl+Shift+Z redo; "Undo" and "Redo" buttons. Undo history is per project (see item 10). `pixel-stitch-undo.spec.ts:23-24`, `:315-319`

### 1.7 Layers

67. **Given** a new project, **then** it has one layer named `Layer 1`; "Add" creates `Layer 2`, then `Layer 3`, listed in that order. `pixel-stitch-undo.spec.ts:112`, `:146`
68. **Given** a layer, **when** you click "Rename <name>", **then** that layer becomes the one you draw on (the test selects layers this way). Double-clicking it opens the "Rename this layer" field; Enter commits. `pixel-stitch-undo.spec.ts:49-51`, `:227-229`
69. **Given** a layer, **when** you open "Opacity of <name>" and press "Hide this layer", **then** that layer's pixels stop showing; the same popover offers "Show this layer". Esc closes it. `pixel-stitch-undo.spec.ts:106-110`, `:142-143`
70. Deleting a layer is a press-and-hold on "Delete this layer"; the row goes while the button is still held. `pixel-stitch-undo.spec.ts:57-68`
71. Reordering: "Reorder <name>" grip, by drag or by focusing it and pressing ArrowUp. `pixel-stitch-undo.spec.ts:165`, `:179`
72. **Given** a project file with layers `Outline` (opacity `1`) and `Fill` (opacity `0.5`) in each of 2 frames, **when** it is imported, **then** the stored project keeps each layer's `name`, `opacity` and `data` exactly. `tests/desktop/native-file-windows.spec.ts:236`
73. **Given** a 1280×800 window with the Animation drawer open, **when** you hover the "Colour" heading and scroll the mouse wheel down, **then** the Layers "Add" button scrolls into view and works, and `Rename Layer 2` and `Rename Layer 1` are both in view afterwards. `tests/e2e/pixel-stitch-layout.spec.ts:20`

### 1.8 Frames & animation

74. **Given** a project, **then** an "Animation" toggle opens and closes the frame drawer (it reports expanded/collapsed). `pixel-stitch-layout.spec.ts:16-17`
75. The drawer has "Create a new animation frame"; each frame tile has "Duplicate this frame" and a press-and-hold "Delete this frame"; tiles are draggable to reorder and show a thumbnail. `pixel-stitch-undo.spec.ts:74-96`
76. **Given** the drawer open, **then** the speed row shows the label `FPS` (Jersey 25) and its number (Inter). `tests/e2e/pixel-stitch-threadbare.spec.ts:104-110`
77. **Given** a project file with `currentFrameIndex: 3`, **when** it's imported, **then** it opens on frame 4. `tests/e2e/pixel-stitch-onion.spec.ts:60-73`, `:125-131` (inferred from the ghost positions)

### 1.9 Onion skin

78. **Given** the drawer open with onion skinning off, **then** the "Previous", "Next" and "Strength" controls are not shown. `pixel-stitch-onion.spec.ts:94-95`
79. **When** you turn on "Onion skinning", **then** Previous = `1`, Next = `1`, Strength = `30` with readout `30%`. With the six-frame "rolling dot" file on frame 4, the ghost of frame 3 and of frame 5 each cover at `0.3`, frames 2 and 6 at `0`. Turning it off hides the controls and the ghosts. `pixel-stitch-onion.spec.ts:88`
80. **Given** a file with `onionSettings: { previous: 2, next: 1, strength: 50 }` on frame 4, **when** onion skinning is on, **then** the fields read `2`, `1`, `50%`; ghost strengths are frame 3 `0.5`, frame 2 `0.25`, frame 1 `0`, frame 5 `0.5`, frame 6 `0`. The nearest ghost takes the strength and farther ones fade evenly toward 0. `pixel-stitch-onion.spec.ts:114`
81. Ghost tints: previous frames tint toward red channel `0x65`, next frames toward red `0x00` (inferred: the tints are the ring colours of item 82, `#6556F0` and `#00BBA7`). `pixel-stitch-onion.spec.ts:14-15`
82. **Given** item 80's state, **then** the frame tiles' top border colours are, in order, `rgb(22, 28, 46)`, `rgb(101, 86, 240)`, `rgb(101, 86, 240)`, `rgb(22, 28, 46)`, `rgb(0, 187, 167)`, `rgb(22, 28, 46)`: ink for the current frame and unghosted frames, violet for previous ghosts, teal for next ghosts. `pixel-stitch-onion.spec.ts:134-136`
83. **When** you press Previous's "Increment" twice, ArrowDown on Next, and ArrowRight 20 times on Strength, **then** Previous `3`, Next `0`, Strength `50` (Next goes down to 0; Strength moves 1 per key). `pixel-stitch-onion.spec.ts:145-154`
84. **Given** item 83 on "Hero", **when** you create "Coin", **then** Coin is at `1`, `1`, `30`. After a reload, Hero is still `3`, `0`, `50`, and Save → Project writes `version: 1` and `onionSettings: { previous: 3, next: 0, strength: 50 }`. `pixel-stitch-onion.spec.ts:139`
85. **Given** a file with `onionSettings: { previous: 9, next: 'two', strength: 0.5 }`, **when** imported, **then** onion skin opens at `1`, `1`, `30`. Invalid settings fall back to defaults (so `9` is out of range for Previous: inferred). `pixel-stitch-onion.spec.ts:182`
86. The board canvas for a 16×16 board is `512` px across (one board pixel = 32 canvas pixels). `pixel-stitch-onion.spec.ts:12-13`

### 1.10 Zoom & pan

87. **Given** a new project in a 1280×800 window, **when** you scroll the mouse wheel up over the board (6 notches), **then** the board zooms in until it overflows its area and can scroll. `tests/e2e/pixel-stitch-pan.spec.ts:10-19`
88. **Given** the zoomed board, **when** you drag with the middle button 120 px left and 80 px up, **then** the view scrolls more than 60 px right and more than 40 px down (the board follows the hand), and after 1.5 s nothing has been painted. `pixel-stitch-pan.spec.ts:37`
89. **Given** a middle-button pan just finished, **when** you left-click the board, **then** it paints. `pixel-stitch-pan.spec.ts:58`
90. There is a "Zoom presets" control showing the zoom as a number, set in Inter. `pixel-stitch-threadbare.spec.ts:102`

### 1.11 Export PNG

Save menu entries used: "Save & Submit to Endless Studios" (first), "Project" (second), then PNG, GIF, Sprite sheet (their order is not asserted).

91. **Given** a new 32×32 project with one stroke, **when** you choose Save → PNG, **then** an "Export PNG" window opens with Scale `×1`, "White background" off, and the size text `32 × 32 px`. **When** you press "Export", **then** the window closes, the file is a PNG of `32 × 32`, the painted pixel is `[255, 0, 255, 255]`, an unpainted corner is `[0, 0, 0, 0]`, and the notice `Frame exported` shows. `tests/e2e/pixel-stitch-export.spec.ts:112-127`
92. **Given** the Scale dropdown open, **then** it lists `9` options, each naming the size it writes; the one for `512 × 512 px` is `×16`. The tests also show `×2` = `64 × 64 px`, `×4` = `128 × 128 px`, `×8` = `256 × 256 px` on a 32 board. The other options aren't asserted. `pixel-stitch-export.spec.ts:131-134`, `:173-175`
93. **When** you export at `128 × 128 px` with White background on, **then** the PNG is `128 × 128`; the painted pixel fills a 4×4 block with no blur (both corners magenta), and empty areas are `[255, 255, 255, 255]`. `pixel-stitch-export.spec.ts:136-144`
94. **Given** "Hero" exported at ×8 on white, **when** you open the window again, pick `64 × 64 px` and press "Cancel", **then** the remembered choice stays ×8 on white. A new project "Coin" opens at ×1, transparent. After a reload Hero opens at `×8`, white on, `256 × 256 px`. Save → Project writes `version: 1` and `exportSettings: { png: { scale: 8, whiteBackground: true } }`, and importing that file opens at ×8 on white. `pixel-stitch-export.spec.ts:147`
95. **Given** a file with no `exportSettings`, or with `exportSettings: { png: { scale: 3, whiteBackground: 'yes' } }`, **when** imported, **then** the PNG window opens at `×1`, white off, `16 × 16 px`. (So ×3 is not a valid scale: inferred.) `pixel-stitch-export.spec.ts:193`
96. **Given** pixels `#FF00FF80` and `#FF00FF66`, **when** exported as PNG, **then** they read `[255, 0, 255, 128]` and `[255, 0, 255, 102]`; empty reads `[0, 0, 0, 0]`. `pixel-stitch-opacity.spec.ts:197-211`
97. The PNG's suggested file name is `pixel-art-frame-1.png` (frame 1 current). `tests/desktop/native-file-windows.spec.ts:114`, `tests/e2e/pixel-stitch-submit.spec.ts:55`

### 1.12 Export GIF

98. **Given** a project with one frame, **when** you choose Save → GIF, **then** the notice `Add more frames to make an animation` shows and no window opens. `pixel-stitch-export.spec.ts:252-255`
99. **Given** a 16×16 file with 2 frames at fps `6` (2×2 magenta squares at (2,3) and (10,12)), **when** you choose Save → GIF, **then** "Export GIF" opens at `×1`, white off, `16 × 16 px`, and says `2 frames · 6 FPS`. Export writes a GIF (starts `GIF8`) of 2 frames, each `16 × 16`; frame 1 has magenta at (2,3),(3,4) and transparent at (10,12),(11,13),(15,0); frame 2 the reverse. The notice `GIF exported` shows. `pixel-stitch-export.spec.ts:257-271`
100. **When** you export at `64 × 64 px` with white on, **then** both frames are `64 × 64`; each square is an 8×8 block (frame 1 magenta at (8,12) and (15,19), white at (40,48), (47,55), (63,0); frame 2 the other way round). `pixel-stitch-export.spec.ts:273-284`
101. **Given** that export, **when** you reopen GIF, **then** it's at `×4` with white on; the PNG window is still `×1`. Save → Project writes `exportSettings: { gif: { scale: 4, whiteBackground: true } }` (only the windows that were used). `pixel-stitch-export.spec.ts:286-297`
102. **Given** 4 frames with lone pixels — [(2,3)], [(5,4),(12,9)], [(5,4),(12,9),(0,9)], [(2,3)] — **when** exported at ×1, transparent and then on white, **then** the window says `4 frames · 6 FPS` and every lone pixel survives in every frame, with empty pixels transparent (or white). `pixel-stitch-export.spec.ts:304`
103. **Given** pixels at alpha `0x80` and `0x66`, **when** exported as GIF, **then** the `0x80` pixel is fully opaque `[255, 0, 255, 255]` and the `0x66` pixel is fully transparent (alpha `0`): GIF rounds at 50%. `pixel-stitch-opacity.spec.ts:213-217`
104. The GIF's suggested file name is `pixel-art-animation.gif`. `native-file-windows.spec.ts:135`

### 1.13 Sprite sheet export & import

Export

105. **Given** a 16×16 file with 3 frames, **when** you choose Save → Sprite sheet, **then** "Export sprite sheet" opens with "Columns" `4`, Scale `×1`, white off, the grid text `4 × 1` and the size `64 × 16 px`. Export writes a `64 × 16` PNG with each frame in its 16-px cell left to right; the empty fourth cell and unpainted areas are `[0, 0, 0, 0]`. The notice `Sprite sheet exported` shows. `pixel-stitch-export.spec.ts:334-353`
106. **When** you set Columns to `2` (then Tab), **then** the text reads `2 × 2` and `32 × 32 px`. At `128 × 128 px` (×4) on white, the PNG is `128 × 128`: frame 1 top-left, frame 2 top-right, frame 3 bottom-left, each pixel an 8×8 block; the empty fourth cell and the rest are white. `pixel-stitch-export.spec.ts:355-371`
107. **When** you reopen the window, **then** Columns is back at `4` (not remembered), Scale `×4` and white on are remembered, and the size reads `256 × 64 px`. Save → Project writes `exportSettings: { sheet: { scale: 4, whiteBackground: true } }`. `pixel-stitch-export.spec.ts:373-383`
108. Half-opaque pixels keep their alpha in the sheet: `[255, 0, 255, 128]`. `pixel-stitch-opacity.spec.ts:248-250`
109. The sheet's suggested file name is `sprite-sheet.png`. `native-file-windows.spec.ts:115`

Import

110. **Given** a project, **when** you choose Import → Sprite sheet, **then** the "Import sprite sheet" window opens with its "Import" button disabled and a "Choose image" button. `tests/e2e/pixel-stitch-host.spec.ts:43-48`
111. **When** you choose `walk-cycle.png` (64×32, red then blue 32×32 halves), **then** the file name shows; with Columns `2`, Rows `1`, "Import" brings the frames in and the notice reads `Imported 2 frames from the sprite sheet`. `pixel-stitch-host.spec.ts:50-61`
112. **When** you cancel the file picker, **then** the window is unchanged: "Choose image" still there, "Import" still disabled. `pixel-stitch-host.spec.ts:64`
113. **Given** a sheet whose cell 1 has a 50% magenta pixel at (3,4), **when** imported into a 32×32 project, **then** the project's first frame stores `#FF00FF80` at (3,4); exporting the sheet again reads `[255, 0, 255, 128]` there and `[0, 0, 255, 255]` at (40,10). `pixel-stitch-opacity.spec.ts:220`
114. **Given** a file that can't be read, **when** chosen, **then** the window says `Couldn't open that file` and `No file chosen`; choosing a readable file then shows its name and clears the message. `native-file-windows.spec.ts:176`

### 1.14 Image import & size window

Test image: a PNG with a solid 10×10 `#FF0000` square at the top left and a 4×4 square of `rgba(0, 0, 255, 0.4)` beside it.

115. **Given** a 32×32 project, **when** you choose Import → Image and pick `button-64.png` (64×64), **then** the "Import image" window opens showing the file name, the options `New project` and `This board`, and two previews: "The image as a new 64 × 64 project" and "The image fitted into this 32 × 32 board". `tests/e2e/pixel-stitch-import-size.spec.ts:71-81`
116. **When** you press "Open as new project", **then** the window closes, a tab `button-64, 64×64` opens selected, the notice reads `Opened button-64.png as a new 64 × 64 project`, and the new project has `canvasSize: 64`, 1 frame, 1 layer, exactly `100` painted pixels: `#FF0000` at (0,0) and (9,9), and `''` at (10,0) (the 40%-alpha blue is dropped). The original board stays at `0` pixels. `pixel-stitch-import-size.spec.ts:83-102`
117. **When** you press "Fit into this board" instead, **then** the notice reads `Image imported`, there is still `1` tab, and the open board has `25` painted pixels (the 10×10 square scaled to 5×5). `pixel-stitch-import-size.spec.ts:105`
118. **When** you press Esc in the window, **then** it closes, there is still `1` tab, no `Image imported` notice, and the board stays at `0` pixels. `pixel-stitch-import-size.spec.ts:115`
119. Only square images of a size the start screen offers, other than the board's own, ask: a `16×16` image asks (preview "The image as a new 16 × 16 project"). A `32×32` image on a 32 board, a `48×48` image and a `64×32` image fit straight in with `Image imported` and no window. `pixel-stitch-import-size.spec.ts:127`
120. A 32×32 black PNG imports into a 32 board directly and shows `Image imported`. `native-file-windows.spec.ts:193`
121. On desktop, the new project's name comes from the picked file's name: `Hero idle.png` → tab `Hero idle, 64×64`, notice `Opened Hero idle.png as a new 64 × 64 project`. `tests/desktop/import-size.spec.ts:14`

### 1.15 Save & Submit

122. **Given** a project, **when** you open Save, **then** the first item reads `Save & Submit to Endless Studios` and the second `Project`. `tests/e2e/pixel-stitch-submit.spec.ts:34`
123. **Given** one pixel painted at the top-left corner, **when** you choose "Save & Submit to Endless Studios", **then** a file `pixel-art-frame-1.png` is saved: a PNG, `32 × 32` (×1), alpha `255` at (0,0) and `0` at (31,31) (always transparent, ignoring the PNG window's settings). Then `https://studio.endlessstudios.com/` opens in a new browser tab, and the notice reads `Image saved, opening Endless Studios`. `pixel-stitch-submit.spec.ts:43`
124. Desktop: the save goes through the Save window (suggested `pixel-art-frame-1.png`, type `PNG image` / `png` only), then the shell is asked to open `https://studio.endlessstudios.com` — in that order, only after the file is written. The app opens no window or tab of its own and doesn't navigate. `tests/desktop/save-and-submit.spec.ts:30`
125. **When** the Save window is cancelled, **then** nothing is written, no link opens, and no notice shows. `save-and-submit.spec.ts:51`
126. **When** the file can't be written, **then** the notice reads `Couldn't save the file there. Pick another folder, or check that there's free space.` and no link opens. `save-and-submit.spec.ts:63`
127. **When** the browser fails to open, **then** the notice reads `Image saved, but Endless Studios didn't open. Go to studio.endlessstudios.com to submit it.` `save-and-submit.spec.ts:72`
128. In Spanish the item reads `Guardar y enviar a Endless Studios` and the notice `Imagen guardada, abriendo Endless Studios`. `pixel-stitch-submit.spec.ts:77`, `save-and-submit.spec.ts:83`

### 1.16 Save & open windows (file types, errors)

129. Save → Project: the Save window suggests `<project name>.tps` and offers only `Pixel Stitch project` (`tps`, `json`). The written file is the project JSON (`version: 1`, `canvasSize: 32`). The notice reads `Project saved`. `native-file-windows.spec.ts:60`
130. Cancelling the Save window writes nothing and shows no notice. `native-file-windows.spec.ts:73`
131. A file that can't be written shows `Couldn't save the file there. Pick another folder, or check that there's free space.` for a project and for an export, and no success notice shows. `native-file-windows.spec.ts:85`
132. PNG and sprite sheet exports offer only `PNG image` (`png`); GIF offers only `GIF animation` (`gif`). The written bytes are the file as-is (PNG signature first). `native-file-windows.spec.ts:101`, `:122`
133. Import → Project offers only `Pixel Stitch project` (`tps`, `json`) and opens the file in a new tab named after the file (`dragon-idle, 16×16`), keeping the open tab. `native-file-windows.spec.ts:139`
134. Cancelling the Open window opens nothing: still `1` tab, nothing read, no error notice. `native-file-windows.spec.ts:152`
135. Import → Image and the sprite sheet's "Choose image" offer only `Image` (`png`, `jpg`, `jpeg`, `gif`, `webp`, `bmp`). `native-file-windows.spec.ts:165`
136. In Spanish, the file types read `Proyecto de Pixel Stitch` and `Imagen`, and a project named `Dragón` is suggested as `Dragón.tps`. `native-file-windows.spec.ts:215`
137. A `.tps` saved by the web version (renamed `Knight`, 2 frames × 2 layers, 16×16) imports into the desktop app as `Knight, 16×16` with both frames and all layer names, opacities and pixels intact. `.tps` files are portable both ways. `native-file-windows.spec.ts:236`

### 1.17 Project file format (.tps) compatibility

138. A `.tps` is JSON with `version: 1`, `canvasSize`, `fps`, `currentFrameIndex`, `frames[{ id, layers[{ id, name, opacity, data }] }]`, where `data` is rows of colour strings (`''` = empty). Optional: `exportSettings` (`png`/`gif`/`sheet` → `{ scale, whiteBackground }`) and `onionSettings` (`{ previous, next, strength }`). `pixel-stitch-projects.spec.ts:287-293`, `pixel-stitch-export.spec.ts:181`, `pixel-stitch-onion.spec.ts:179`
139. **Given** an old-app file with pixels `rgba(231, 97, 97, 0.5)`, `rgba(0, 0, 0, 1)`, `#4697AC`, `rgba(70, 151, 172, 0)`, **when** imported, **then** they're stored as `#E7616180`, `#000000`, `#4697AC`, `''`, and Save → Project writes the same. `pixel-stitch-opacity.spec.ts:150`
140. An imported tab is named after the file without `.tps` (`dragon-idle.tps` → `dragon-idle`). `pixel-stitch-projects.spec.ts:299-302`

### 1.18 Languages & Arabic

141. Desktop, English system: the tool starts in English; the "Language" dropdown reads `English`. `tests/desktop/language-and-version.spec.ts:34`
142. **When** you pick `Español`, **then** everything switches at once: heading `Proyecto nuevo`, the start tab `Proyecto nuevo`, button `Crear proyecto`, the dropdown is now `Idioma` reading `Español`, and the document language is `es`. `language-and-version.spec.ts:40`
143. **Given** Spanish picked, **when** the tool relaunches, **then** it opens in Spanish even though the system is English. `language-and-version.spec.ts:54`
144. The language dropdown works from the keyboard: focus, Enter, Enter on `Español`. `language-and-version.spec.ts:65`
145. The dropdown lists exactly `English`, `Español`, `العربية`. Picking Arabic shows heading `مشروع جديد`, button `إنشاء مشروع`, dropdown `اللغة` reading `العربية`, document language `ar`. Nothing turns right-to-left, the tool's direction stays `ltr`, and the heading text starts at the same x (within 1 px) as in English. `language-and-version.spec.ts:80`
146. Arabic is remembered across a relaunch. `language-and-version.spec.ts:99`
147. Arabic system on first run: the tool starts in Arabic, left to right, with `الإصدار <version>`. Spanish system: Spanish, with `Versión <version>`. French (any other) system: English. `language-and-version.spec.ts:113`, `:143`, `:154`
148. Arabic font stacks: headings `Jersey 25` then `Changa`; body `Inter` then `Noto Sans Arabic` (Arabic letters fall through to the Arabic faces; digits and Latin keep Jersey 25/Inter). Both Arabic faces load from the bundle. `language-and-version.spec.ts:120`
149. Web: picking `العربية` from the account menu ("Change language") translates the tool but doesn't mirror it: the "Create project" button keeps its right edge (within 1 px) as the label changes to `إنشاء مشروع`; no element is `rtl`; the tool element has `lang="ar"` and direction `ltr`; the platform's own copy stays English. `tests/e2e/web-pixel-stitch-arabic.spec.ts:15`
150. Web: Arabic loads `Changa` and `Noto Sans Arabic`; pages outside the tool load neither. `web-pixel-stitch-arabic.spec.ts:39`, `:46`

### 1.19 Look (Threadbare)

151. The header shows the Threadbare logo (image named `Threadbare`) and the project tabs. On the web the platform's "Endless Studios" bar sits above the tool; the desktop app has none. `tests/e2e/pixel-stitch-threadbare.spec.ts:26`
152. Even when the host is in dark mode, the tool stays light: "Save" has background `rgb(33, 125, 148)` (`#217D94`, the tool colour) and text `rgb(255, 255, 255)`; "Undo" text is `rgb(22, 28, 46)` (`#161C2E`); the error red (hold-to-delete, error notices) is `rgb(222, 27, 65)` (`#DE1B41`) whatever the host sets. `pixel-stitch-threadbare.spec.ts:39`
153. The tool colour is one token: changing it recolours "Save" and the keyboard focus ring (outline colour), and the selected-stitch colour follows it too. Focus reached with Tab shows a visible outline. `pixel-stitch-threadbare.spec.ts:67`
154. Fonts: control labels ("Save", "Create project") and headings in `Jersey 25`; body text and the notice line in `Inter`; numbers stay in Inter even on controls (zoom readout, FPS value), while the `FPS` label is Jersey 25. Jersey 25 must actually load. `pixel-stitch-threadbare.spec.ts:93`, `tests/desktop/offline.spec.ts:79`
155. Every icon renders (has its glyph) on the start screen, in the editor, in menus and in dialogs (including the dialog's close button). `offline.spec.ts:59`

### 1.20 Persistence & autosave

156. Autosave writes about 1 s after the last change (tests wait 1.5 s before checking). `pixel-stitch-export.spec.ts:167-168`, `pixel-stitch-onion.spec.ts:164-165`
157. Closing a tab writes any pending change at once. `pixel-stitch-projects.spec.ts:143-145`
158. Per-project settings (export choices, onion settings) are autosaved and survive a reload. `pixel-stitch-export.spec.ts:147`, `pixel-stitch-onion.spec.ts:139`
159. Open tabs, their order and the front tab survive a reload/relaunch. `pixel-stitch-projects.spec.ts:189`, `tests/shell/storage.spec.ts:98`
160. Kept colours survive a reload and stay out of project files. `pixel-stitch-colours.spec.ts:251`
161. A pre-projects drawing stored under the single key `pixel-stitch-project` (16×16, the diagonal painted) opens as tab `Untitled 1, 16×16`, its `16` pixels are stored as a project, and the old key is removed. (Web storage migration.) `pixel-stitch-projects.spec.ts:243`
162. Desktop: a project and its drawing come back after quitting. Storage holds exactly `pixel-stitch-projects.json`, `pixel-stitch-workspace.json` and `projects/` (the kept-colours file appears only once they change); each project is `projects/<id>.tps` written as 2-space pretty JSON, the same as Save → Project, and nothing goes to web storage. That stored file imports as a project. `tests/shell/storage.spec.ts:55`
163. Desktop: 30 projects of 128×128 with 4 frames each (tens of MB) open and save fine. `storage.spec.ts:119`
164. Desktop: a failed disk write shows `Couldn't save to disk` (Spanish `No se pudo guardar en el disco`) once per run of failures, not once per autosave; after writes succeed again, a new failure gets a new notice. `storage.spec.ts:160`
165. Desktop: closing the window right after strokes in two tabs saves both strokes before quitting, and the next launch reopens with the front tab selected. Closing with nothing pending quits in under 3 s. `tests/shell/close.spec.ts:37`, `:66`
166. Desktop: when the final write fails on close, a dialog `Quit without saving?` says `Couldn't save to disk` with buttons `Don't quit` and `Quit anyway` (Spanish `¿Salir sin guardar?`, `No salir`, `Salir de todos modos`). "Don't quit" keeps the app and the drawing (still running 11 s later); "Quit anyway" quits. If the disk recovers, closing quits normally and the change is saved. `close.spec.ts:79-142`

---

## 2. Web, desktop and offline-only behaviour: does it apply in Godot?

| # | Behaviour | Source | In a Godot editor plugin |
|---|---|---|---|
| W-1 | Tool lives at `/make/pixel-stitch` under the platform's Studio bar; desktop root shows the tool alone, no links, no "PREVIEW AS" control. | `pixel-stitch-threadbare.spec.ts:32-36`, `offline.spec.ts:40` | Not applicable in Godot. The plugin shows the tool alone, like the desktop root. |
| W-2 | Web language picked from the platform account menu ("Change language"); web start screen has no language control or version. | `web-pixel-stitch-arabic.spec.ts:15`, `web-pixel-stitch-start-screen.spec.ts:9` | Not applicable in Godot. |
| W-3 | Desktop start screen has a Language dropdown (English/Español/العربية), follows the system language on first run, remembers the pick; shows `Version x`. | `language-and-version.spec.ts` | Still matters, adapted: the three languages and every translated string apply. Whether the language follows the Godot editor's language or keeps its own dropdown is a spec decision (inferred). The version line is optional. |
| W-4 | No right-to-left mirroring in Arabic; Changa / Noto Sans Arabic as fallbacks behind Jersey 25 / Inter. | `language-and-version.spec.ts:80`, `:120` | Still matters. Godot Controls must not use RTL layout direction; set font fallbacks on the theme's fonts. "Arabic fonts don't load outside the tool" is not applicable in Godot. |
| W-5 | Tool stays light while the platform is dark (`nuxt-color-mode`). | `pixel-stitch-threadbare.spec.ts:39` | Still matters in spirit: the tool keeps its own light theme over the dark Godot editor theme. The colour-mode mechanism is not applicable. |
| W-6 | Content security policy (desktop `default-src 'self'`, nothing refused across every import/export). | `tests/desktop/content-security-policy.spec.ts:39` | Not applicable in Godot. |
| W-7 | Offline single HTML file (`Pixel Stitch.html`), fonts and images inlined as `data:`, its own CSP refuses `fetch` (`connect-src`), language remembered in that browser. | `tests/desktop/offline-html.spec.ts` | Not applicable in Godot. |
| W-8 | No network requests at all: fonts, icons and images come from the bundle. | `offline.spec.ts:49`, `tests/shell/app.spec.ts:22` | Still matters: the plugin must ship Jersey 25, Inter, Changa, Noto Sans Arabic and its icons inside the addon and make no network calls. |
| W-9 | Tauri shell commands `storage_read`/`storage_write`/`storage_remove` (projects as files on disk). | `tests/desktop/fakeShell.ts:48-55`, `tests/shell/storage.spec.ts` | Mechanism not applicable in Godot. The behaviour still matters: projects persist as files, an index plus one `.tps` per project, plus open tabs and kept colours. Where they live (`user://`, `res://`, or the editor settings dir) is a spec decision. |
| W-10 | Web storage: `localStorage` keys, quota error `Couldn't save: this browser's storage is full.`, migration of the old `pixel-stitch-project` and `pixel-stitch-palette` keys. | `pixel-stitch-projects.spec.ts:243`, `:263`, `:306` | Not applicable in Godot (no legacy browser data). Replace the quota error with the disk-write error of item 164. |
| W-11 | Native Save/Open windows (`save_dialog`, `write_saved_file`, `open_dialog`, `read_opened_file`) with suggested names and one file type each; cancel = silent no-op; write/read failures show messages. | `native-file-windows.spec.ts` | Still matters: use `EditorFileDialog` with the same filters, suggested names, cancel behaviour and error notices. |
| W-12 | Web downloads and browser file pickers (`download` / `filechooser`). | e2e tests throughout | Not applicable in Godot; replaced by W-11. |
| W-13 | Save & Submit opens Studio through `open_url` in the system browser, never inside the app; link failure message. The Tauri `open_url` allowlist is what permits only that URL. | `save-and-submit.spec.ts`, `fakeShell.ts:68-70` | Allowlist: not applicable in Godot. Whether Save & Submit stays in a Threadbare editor plugin is a spec decision; if it stays, use `OS.shell_open` after the file is written and keep the three notices. |
| W-14 | Desktop window: title `Pixel Stitch`, remembers size/position/maximised, minimum viewport `970 × 640`, a second launch focuses the running window. | `tests/shell/app.spec.ts:22-89` | Not applicable in Godot (the plugin lives in the editor's window). The 970×640 minimum is a useful floor for the plugin's main-screen layout (inferred). |
| W-15 | Desktop release build disables browser keys (F5, Ctrl+R, Ctrl+Shift+R, Ctrl±, Ctrl+0, F12, Ctrl+Shift+I/J) and the page right-click menu, while the tool's Ctrl+Z still works. | `app.spec.ts:92` | Browser keys: not applicable in Godot. What still matters: the tool's shortcuts (Ctrl+Z/Y/Shift+Z, and Ctrl+C/V per the release checklist) act on the tool when it has focus and don't trigger the Godot editor's own undo or other editor actions (inferred). |
| W-16 | Flush pending autosave on window close; "Quit without saving?" dialog when the last write fails. | `tests/shell/close.spec.ts` | Still matters, adapted: flush on plugin disable, editor quit and project close (`_save_external_data` / `_exit_tree`, inferred), and warn before losing unsaved work. |
| W-17 | Touch long-press (700 ms) on a kept square stores the colour. | `pixel-stitch-colours.spec.ts:225` | Mostly not applicable in Godot (desktop editor, mouse). Shift+click and Shift+Enter cover the same action. |
| W-18 | Accessible names, ARIA roles (tablist, grid, toolbar, switch, spinbutton), `aria-live` notice line, roving Tab stops. | all e2e tests | The ARIA mechanics are not applicable in Godot, but the keyboard behaviour (one Tab stop per palette/kept row, arrow/Home/End navigation, Enter to pick) and the tooltip/label texts still matter. |
| W-19 | Installers, size budget (15 MB), SmartScreen, Start menu entry, uninstall, portable .exe, .deb/.rpm/AppImage. | release checklist | Not applicable in Godot. Distribution is the addon folder. |
| W-20 | Fake shell itself (`__TAURI_INTERNALS__` stand-in). | `fakeShell.ts` | Not applicable in Godot. The Godot equivalent of these tests needs its own seam for file dialogs and URL opening if they are to be automated (inferred). |

---

## 3. In the release checklist but not covered by any test

Source: `docs/pixel-stitch-desktop-release-checklist.md`. Items marked "Godot" are worth carrying into the plugin's manual checks; the rest are desktop-packaging only.

| # | Release checklist step | Line | Godot |
|---|---|---|---|
| S-1 | Saving a project after deleting `.tps` from the name still produces a file ending in `.tps`. | 79 | Godot |
| S-2 | A JPG imported through Import → Image becomes pixels (tests only use PNG). | 85 | Godot |
| S-3 | The sprite sheet export window shows a preview of the frames as the sheet lays them out (tests check only the grid and size texts). | 84 | Godot |
| S-4 | Each Save/Open window cancelled with Esc as well as Cancel changes nothing (tests cancel only through the fake shell). | 88 | Godot |
| S-5 | Ctrl+C / Ctrl+V copy and paste a selection. No test covers selection or clipboard at all. | 102 | Godot |
| S-6 | Saving over a file another program has locked, or into a read-only folder: `Couldn't save the file there…` shows and the app keeps working (tests fake the failure). | 89 | Godot |
| S-7 | Spanish file-type names `Imagen PNG` and `Animación GIF` (tests assert only `Proyecto de Pixel Stitch` and `Imagen`). | 90 | Godot |
| S-8 | Saved files open in other apps (image viewer; `.tps` back in Pixel Stitch). | 73 | Godot |
| S-9 | Save & Submit really opens the system's default browser, and cancelling opens none (tests fake the shell). | 87 | Godot, if Save & Submit is kept |
| S-10 | First launch with the network off: fonts, icons and drawing all work (automated only with a proxy, not a real offline machine). | 50-57 | Godot (no network calls) |
| S-11 | Language follows the real OS language on a fresh install (Windows display language, Ubuntu `LANG`). | 59-69 | Only if the plugin follows a system/editor language |
| S-12 | Browser behaviour off on Ubuntu (right-click, reload, devtools, page zoom); tests run on Windows only. | 92-102 | Not applicable in Godot, except Ctrl+Z / Ctrl+C / Ctrl+V still working |
| S-13 | Window remembers size, place and maximised state; minimum size; single instance, on Ubuntu (shell tests cover Windows only). | 104-111 | Not applicable in Godot |
| S-14 | Install without UAC into `%LOCALAPPDATA%\Pixel Stitch`; `.deb` pulls `libwebkit2gtk-4.1-0`; app name and icon in Start menu, title bar, taskbar, Alt+Tab; version in Settings → Apps / `apt show`. | 40-48 | Not applicable in Godot |
| S-15 | Uninstall removes the entry and the install folder. | 113-119 | Not applicable in Godot |
| S-16 | Offline HTML from the zip, double-clicked with the network off. | 121-125 | Not applicable in Godot |
| S-17 | Portable .exe runs without install or UAC, keeps projects across runs, isn't listed as installed. | 127-135 | Not applicable in Godot |
| S-18 | Fedora `.rpm` and AppImage spot checks; installer size budget 15 MB. | 25-27, 137-142 | Not applicable in Godot |

---

## Gaps worth knowing before you build

- Whole feature areas have no automated check: drawing tools other than pencil/eraser/eyedropper (fill, line, shapes, mirror, brush size), selection and clipboard, zoom presets' values, FPS changes and playback, layer opacity editing (only hide/show), frame drag beyond one swap. Parity for those has to come from the feature parts of this spec and side-by-side comparison with the web app.
- Exact scale list for exports (9 options) is only partly pinned: ×1, ×2, ×4, ×8, ×16 are asserted, ×3 is rejected in files; the rest must be read from the web app.
- Hold-to-delete duration and the onion skin's max frame count are not asserted (tests hold 1.5 s; `previous: 9` is rejected).
