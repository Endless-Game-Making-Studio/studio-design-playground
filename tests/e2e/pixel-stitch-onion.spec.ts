import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

// Adjustable onion skin (issue #72): how many ghosts show before and after the
// current frame and how strong they are, remembered per project in storage and
// in the .tps. The nearest ghost on each side takes the chosen strength and
// the farther ones fade evenly toward 0.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'

const BOARD = 16
// The board canvas is 512 px across, so one board pixel is 32 canvas pixels.
const CELL = 512 / BOARD
const GHOST_PREVIOUS_RED = 0x65
const GHOST_NEXT_RED = 0x00
const INK = 'rgb(22, 28, 46)'
const RING_PREVIOUS = 'rgb(101, 86, 240)'
const RING_NEXT = 'rgb(0, 187, 167)'

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${escapeRegExp(name)}, `) })
const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')
const previousField = (page: Page) => panel(page).getByRole('spinbutton', { name: 'Previous' })
const nextField = (page: Page) => panel(page).getByRole('spinbutton', { name: 'Next' })
// Nuxt UI names every slider thumb "Thumb"; the label sits on the slider's root.
const strengthSlider = (page: Page) => panel(page).locator('[aria-label="Strength"]').getByRole('slider')

async function openTool(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
}

async function createProject(page: Page, name: string) {
  if (await page.getByRole('button', { name: 'Create project' }).count() === 0) {
    await page.getByRole('button', { name: 'New project' }).click()
  }
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
}

async function importProject(page: Page, name: string, file: object) {
  await panel(page).getByRole('button', { name: 'Import' }).click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Project/ }).click()])
  await chooser.setFiles({ name: `${name}.tps`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
}

async function openDrawer(page: Page) {
  await panel(page).getByRole('button', { expanded: false }).filter({ hasText: 'Animation' }).click()
}

async function turnOnionSkinOn(page: Page) {
  const toggle = panel(page).getByRole('switch', { name: 'Onion skinning' })
  await toggle.click()
  await expect(toggle).toBeChecked()
}

/** Six frames, one painted pixel each, two to the right per frame along row 4. */
function rollingDot(extra: object = {}) {
  return {
    version: 1,
    canvasSize: BOARD,
    fps: 8,
    currentFrameIndex: 3,
    frames: Array.from({ length: 6 }, (_, index) => {
      const data = Array.from({ length: BOARD }, () => Array(BOARD).fill(''))
      data[4]![index * 2] = '#000000'
      return { id: index + 1, layers: [{ id: index + 1, name: 'Layer 1', opacity: 1, data }] }
    }),
    ...extra
  }
}

/**
 * How strongly the ghost tint covers board pixel (x, 4), worked out from the
 * red channel against the empty pixel beside it. Painted pixels sit on even
 * columns, so the neighbour to the right is in the same checkerboard square.
 */
async function ghostAlpha(page: Page, x: number, tintRed: number) {
  const [painted, empty] = await panel(page).locator('canvas').first().evaluate((canvas, points) => {
    const ctx = (canvas as HTMLCanvasElement).getContext('2d')!
    return points.map(([px, py]) => ctx.getImageData(px!, py!, 1, 1).data[0]!)
  }, [[x * CELL + CELL / 2, 4 * CELL + CELL / 2], [(x + 1) * CELL + CELL / 2, 4 * CELL + CELL / 2]])
  return (empty! - painted!) / (empty! - tintRed)
}

test('the onion skin controls show only while onion skinning is on, at 1, 1 and 30% by default', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Scratch')
  await importProject(page, 'old-app', rollingDot())
  await openDrawer(page)

  await expect(previousField(page)).toHaveCount(0)
  await expect(strengthSlider(page)).toHaveCount(0)

  await turnOnionSkinOn(page)
  await expect(previousField(page)).toHaveValue('1')
  await expect(nextField(page)).toHaveValue('1')
  await expect(strengthSlider(page)).toHaveAttribute('aria-valuenow', '30')
  await expect(panel(page).getByText('30%', { exact: true })).toBeVisible()

  // The default looks as the fixed onion skin did: one ghost each way at 30%.
  expect(await ghostAlpha(page, 4, GHOST_PREVIOUS_RED)).toBeCloseTo(0.3, 1)
  expect(await ghostAlpha(page, 8, GHOST_NEXT_RED)).toBeCloseTo(0.3, 1)
  expect(await ghostAlpha(page, 2, GHOST_PREVIOUS_RED)).toBeCloseTo(0, 2)
  expect(await ghostAlpha(page, 10, GHOST_NEXT_RED)).toBeCloseTo(0, 2)

  await panel(page).getByRole('switch', { name: 'Onion skinning' }).click()
  await expect(previousField(page)).toHaveCount(0)
  expect(await ghostAlpha(page, 4, GHOST_PREVIOUS_RED)).toBeCloseTo(0, 2)
})

test('farther ghosts fade evenly and every ghosted frame gets its ring on the strip', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Scratch')
  await importProject(page, 'rolling', rollingDot({ onionSettings: { previous: 2, next: 1, strength: 50 } }))
  await openDrawer(page)
  await turnOnionSkinOn(page)

  await expect(previousField(page)).toHaveValue('2')
  await expect(nextField(page)).toHaveValue('1')
  await expect(panel(page).getByText('50%', { exact: true })).toBeVisible()

  // Frame 4 is current: frames 3 and 2 behind it at 50% and 25%, frame 5 ahead
  // at 50%, frames 1 and 6 out of reach.
  expect(await ghostAlpha(page, 4, GHOST_PREVIOUS_RED)).toBeCloseTo(0.5, 1)
  expect(await ghostAlpha(page, 2, GHOST_PREVIOUS_RED)).toBeCloseTo(0.25, 1)
  expect(await ghostAlpha(page, 0, GHOST_PREVIOUS_RED)).toBeCloseTo(0, 2)
  expect(await ghostAlpha(page, 8, GHOST_NEXT_RED)).toBeCloseTo(0.5, 1)
  expect(await ghostAlpha(page, 10, GHOST_NEXT_RED)).toBeCloseTo(0, 2)

  // The frame tiles are the draggable items holding a thumbnail canvas.
  const rings = await panel(page).locator('[draggable="true"]:has(canvas)').evaluateAll(tiles =>
    tiles.map(tile => getComputedStyle(tile).borderTopColor))
  expect(rings).toEqual([INK, RING_PREVIOUS, RING_PREVIOUS, INK, RING_NEXT, INK])
})

test('onion settings are remembered per project and written into the .tps', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Hero')
  await openDrawer(page)
  await turnOnionSkinOn(page)

  const increment = previousField(page).locator('..').getByRole('button', { name: 'Increment' })
  await increment.click()
  await increment.click()
  await expect(previousField(page)).toHaveValue('3')
  await nextField(page).focus()
  await page.keyboard.press('ArrowDown')
  await expect(nextField(page)).toHaveValue('0')
  await strengthSlider(page).focus()
  for (let step = 0; step < 20; step++) await page.keyboard.press('ArrowRight')
  await expect(strengthSlider(page)).toHaveAttribute('aria-valuenow', '50')

  // Another project keeps its own, at the defaults.
  await createProject(page, 'Coin')
  await openDrawer(page)
  await turnOnionSkinOn(page)
  await expect(previousField(page)).toHaveValue('1')
  await expect(nextField(page)).toHaveValue('1')
  await expect(strengthSlider(page)).toHaveAttribute('aria-valuenow', '30')

  // The autosave runs a second after the change.
  await page.waitForTimeout(1500)
  await page.reload()
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await tab(page, 'Hero').click()
  await openDrawer(page)
  await turnOnionSkinOn(page)
  await expect(previousField(page)).toHaveValue('3')
  await expect(nextField(page)).toHaveValue('0')
  await expect(strengthSlider(page)).toHaveAttribute('aria-valuenow', '50')

  await panel(page).getByRole('button', { name: 'Save' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /Project/ }).click()])
  const saved = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(saved.version).toBe(1)
  expect(saved.onionSettings).toEqual({ previous: 3, next: 0, strength: 50 })
})

test('a project file with broken onion settings opens at the defaults', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Scratch')
  await importProject(page, 'hand-edited', rollingDot({ onionSettings: { previous: 9, next: 'two', strength: 0.5 } }))
  await openDrawer(page)
  await turnOnionSkinOn(page)
  await expect(previousField(page)).toHaveValue('1')
  await expect(nextField(page)).toHaveValue('1')
  await expect(strengthSlider(page)).toHaveAttribute('aria-valuenow', '30')
})
