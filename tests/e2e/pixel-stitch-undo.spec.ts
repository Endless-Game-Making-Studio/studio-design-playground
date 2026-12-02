import { expect, test, type Page } from '@playwright/test'

// Undo and Redo across layers and frames (issue #53), driven with the keys and
// buttons an artist uses and checked against what the board, the layer list
// and the frame strip show.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'
const SIZE = 32

const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')
const canvas = (page: Page) => panel(page).locator('main canvas')
const layerRow = (page: Page, name: string) =>
  panel(page).getByRole('listitem').filter({ has: page.getByRole('button', { name: `Rename ${name}`, exact: true }) })

async function openEditor(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('button', { name: 'New project' })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('radiogroup').getByText(`${SIZE}×${SIZE}`, { exact: true }).click()
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(canvas(page)).toBeVisible()
}

const undo = (page: Page) => page.keyboard.press('Control+z')
const redo = (page: Page) => page.keyboard.press('Control+y')

/** Paints one board pixel with the current colour. */
async function paint(page: Page, x: number, y: number) {
  const box = (await canvas(page).boundingBox())!
  const cell = box.width / SIZE
  await canvas(page).click({ position: { x: (x + 0.5) * cell, y: (y + 0.5) * cell } })
}

/** Whether the board shows the default magenta at one pixel. */
function painted(page: Page, x: number, y: number) {
  return canvas(page).evaluate((element: HTMLCanvasElement, [px, py, size]) => {
    const cell = element.width / size!
    const [r, g, b] = element.getContext('2d')!
      .getImageData(Math.floor((px! + 0.5) * cell), Math.floor((py! + 0.5) * cell), 1, 1).data
    return r === 255 && g === 0 && b === 255
  }, [x, y, SIZE])
}

/** The layer names in the order the list shows them. */
function layerNames(page: Page) {
  return panel(page).getByRole('button', { name: /^Rename / })
    .evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')!.replace(/^Rename /, '')))
}

async function selectLayer(page: Page, name: string) {
  await panel(page).getByRole('button', { name: `Rename ${name}`, exact: true }).click()
}

async function addLayer(page: Page) {
  await panel(page).getByRole('button', { name: 'Add', exact: true }).first().click()
}

// Delete is a hold: press, wait for the row to go, release.
async function holdToDelete(page: Page, button: ReturnType<Page['getByRole']>, gone: () => Promise<void>) {
  await button.hover()
  await page.mouse.down()
  await gone()
  await page.mouse.up()
}

async function deleteLayer(page: Page, name: string) {
  const row = layerRow(page, name)
  await holdToDelete(page, row.getByRole('button', { name: 'Delete this layer' }), () => expect(row).toHaveCount(0))
}

async function openAnimation(page: Page) {
  await panel(page).getByRole('button', { expanded: false }).filter({ hasText: 'Animation' }).click()
}

const duplicateButtons = (page: Page) => panel(page).getByRole('button', { name: 'Duplicate this frame' })
const frameTiles = (page: Page) =>
  panel(page).locator('[draggable="true"]').filter({ has: page.getByRole('button', { name: 'Duplicate this frame' }) })

/** Whether a frame's thumbnail in the strip shows any magenta. */
function tilePainted(page: Page, index: number) {
  return frameTiles(page).nth(index).locator('canvas').evaluate((element: HTMLCanvasElement) => {
    const { data } = element.getContext('2d')!.getImageData(0, 0, element.width, element.height)
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255) return true
    }
    return false
  })
}

async function deleteFrame(page: Page, index: number) {
  const count = await duplicateButtons(page).count()
  await holdToDelete(
    page,
    frameTiles(page).nth(index).getByRole('button', { name: 'Delete this frame' }),
    () => expect(duplicateButtons(page)).toHaveCount(count - 1)
  )
}

/** The project as written to storage, for comparing files before and after. */
async function storedProject(page: Page) {
  return page.evaluate(() => {
    const [entry] = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string }[]
    return entry ? localStorage.getItem(`pixel-stitch-project:${entry.id}`) : null
  })
}

async function setHidden(page: Page, name: string, hidden: boolean) {
  await panel(page).getByRole('button', { name: `Opacity of ${name}` }).click()
  await page.getByRole('button', { name: hidden ? 'Hide this layer' : 'Show this layer' }).click()
  await page.keyboard.press('Escape')
}

test('undo removes a layer that was just added, and redo brings it back', async ({ page }) => {
  await openEditor(page)
  await addLayer(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2'])

  await undo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1'])

  await redo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2'])
})

test('undoing a delete and then a drawing changes the layer that was drawn on', async ({ page }) => {
  await openEditor(page)
  await paint(page, 2, 2)
  await addLayer(page)
  await paint(page, 10, 10)

  await deleteLayer(page, 'Layer 1')
  await expect.poll(() => layerNames(page)).toEqual(['Layer 2'])
  expect(await painted(page, 2, 2)).toBe(false)

  await undo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2'])
  await expect.poll(() => painted(page, 2, 2)).toBe(true)

  // This undo belongs to Layer 2's stroke: Layer 1 keeps its pixel.
  await undo(page)
  await expect.poll(() => painted(page, 10, 10)).toBe(false)
  expect(await painted(page, 2, 2)).toBe(true)
  await setHidden(page, 'Layer 1', true)
  await expect.poll(() => painted(page, 2, 2)).toBe(false)
})

test('undo brings a deleted layer back with its drawing, in its old place', async ({ page }) => {
  await openEditor(page)
  await addLayer(page)
  await paint(page, 4, 4)
  await addLayer(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2', 'Layer 3'])

  await deleteLayer(page, 'Layer 2')
  await expect.poll(() => painted(page, 4, 4)).toBe(false)

  await undo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2', 'Layer 3'])
  await expect.poll(() => painted(page, 4, 4)).toBe(true)

  await redo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 3'])
  await expect.poll(() => painted(page, 4, 4)).toBe(false)
})

test('undo puts a layer moved with the arrow keys back where it was', async ({ page }) => {
  await openEditor(page)
  await addLayer(page)
  await panel(page).getByRole('button', { name: 'Reorder Layer 2' }).focus()
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => layerNames(page)).toEqual(['Layer 2', 'Layer 1'])

  await undo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2'])

  await redo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 2', 'Layer 1'])
})

test('one undo reverses a whole drag of a layer', async ({ page }) => {
  await openEditor(page)
  await addLayer(page)
  await addLayer(page)

  const grip = (await panel(page).getByRole('button', { name: 'Reorder Layer 1' }).boundingBox())!
  const last = (await layerRow(page, 'Layer 3').boundingBox())!
  const x = grip.x + grip.width / 2
  const from = grip.y + grip.height / 2
  const to = last.y + last.height * 0.9
  await page.mouse.move(x, from)
  await page.mouse.down()
  // One move per frame, as a hand does. The drag reads the pointer once a
  // frame and moves a row at most one place per read, so a burst of moves
  // inside one frame (what WebKit gets from `steps`) carries it one place, or
  // none if the release lands before the first read. Halfway the hand rests,
  // which must not split the drag into two steps.
  for (let step = 1; step <= 20; step++) {
    await page.mouse.move(x, from + (to - from) * step / 20)
    await page.evaluate(() => new Promise(requestAnimationFrame))
    if (step === 10) await page.waitForTimeout(600)
  }
  await page.mouse.up()
  await expect.poll(() => layerNames(page)).toEqual(['Layer 2', 'Layer 3', 'Layer 1'])

  await undo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2', 'Layer 3'])
})

test('undo goes back to the layer that was selected before the change', async ({ page }) => {
  await openEditor(page)
  await addLayer(page)
  await selectLayer(page, 'Layer 1')
  await addLayer(page)

  await undo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Layer 2'])

  // The next stroke lands on Layer 1, the layer selected before the add.
  await paint(page, 6, 6)
  await expect.poll(() => painted(page, 6, 6)).toBe(true)
  await setHidden(page, 'Layer 1', true)
  await expect.poll(() => painted(page, 6, 6)).toBe(false)
})

test('renaming a layer is not a step of its own', async ({ page }) => {
  await openEditor(page)
  await addLayer(page)
  await panel(page).getByRole('button', { name: 'Rename Layer 2', exact: true }).dblclick()
  await panel(page).getByRole('textbox', { name: 'Rename this layer' }).fill('Sky')
  await page.keyboard.press('Enter')
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Sky'])

  await undo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1'])
  await redo(page)
  await expect.poll(() => layerNames(page)).toEqual(['Layer 1', 'Sky'])
})

test('undo and redo add and duplicate frames', async ({ page }) => {
  await openEditor(page)
  await openAnimation(page)
  await paint(page, 3, 3)

  await frameTiles(page).first().getByRole('button', { name: 'Duplicate this frame' }).click()
  await expect(duplicateButtons(page)).toHaveCount(2)
  await panel(page).getByRole('button', { name: 'Create a new animation frame' }).click()
  await expect(duplicateButtons(page)).toHaveCount(3)
  await expect.poll(() => painted(page, 3, 3)).toBe(false)

  await undo(page)
  await expect(duplicateButtons(page)).toHaveCount(2)
  // Back on the duplicate, which was the frame in front before the add.
  await expect.poll(() => painted(page, 3, 3)).toBe(true)

  await undo(page)
  await expect(duplicateButtons(page)).toHaveCount(1)

  await redo(page)
  await expect(duplicateButtons(page)).toHaveCount(2)
  await expect.poll(() => tilePainted(page, 1)).toBe(true)
  await redo(page)
  await expect(duplicateButtons(page)).toHaveCount(3)
})

test('undo brings a deleted frame back and puts the artist on it', async ({ page }) => {
  await openEditor(page)
  await openAnimation(page)
  await paint(page, 3, 3)
  await panel(page).getByRole('button', { name: 'Create a new animation frame' }).click()
  await expect(duplicateButtons(page)).toHaveCount(2)
  await paint(page, 8, 8)

  await deleteFrame(page, 1)
  await expect.poll(() => painted(page, 3, 3)).toBe(true)

  await undo(page)
  await expect(duplicateButtons(page)).toHaveCount(2)
  await expect.poll(() => painted(page, 8, 8)).toBe(true)
  expect(await painted(page, 3, 3)).toBe(false)

  await redo(page)
  await expect(duplicateButtons(page)).toHaveCount(1)
  await expect.poll(() => painted(page, 3, 3)).toBe(true)
})

test('undo puts a dragged frame back in its place', async ({ page }) => {
  await openEditor(page)
  await openAnimation(page)
  await paint(page, 3, 3)
  await panel(page).getByRole('button', { name: 'Create a new animation frame' }).click()
  await expect(duplicateButtons(page)).toHaveCount(2)

  await frameTiles(page).nth(1).dragTo(frameTiles(page).nth(0))
  await expect.poll(() => tilePainted(page, 1)).toBe(true)
  expect(await tilePainted(page, 0)).toBe(false)

  await undo(page)
  await expect.poll(() => tilePainted(page, 0)).toBe(true)
  expect(await tilePainted(page, 1)).toBe(false)

  await redo(page)
  await expect.poll(() => tilePainted(page, 1)).toBe(true)
})

test('drawing undo keeps its ten steps, its buttons and its shortcuts', async ({ page }) => {
  await openEditor(page)
  for (let x = 0; x < 11; x++) await paint(page, x, 0)
  await expect.poll(() => painted(page, 10, 0)).toBe(true)

  const undoButton = panel(page).getByRole('button', { name: 'Undo', exact: true })
  for (let step = 0; step < 10; step++) await undo(page)
  await expect(undoButton).toBeDisabled()
  await expect.poll(() => painted(page, 1, 0)).toBe(false)
  expect(await painted(page, 0, 0)).toBe(true)

  await page.keyboard.press('Control+Shift+z')
  await expect.poll(() => painted(page, 1, 0)).toBe(true)
  await panel(page).getByRole('button', { name: 'Redo', exact: true }).click()
  await expect.poll(() => painted(page, 2, 0)).toBe(true)
  await undoButton.click()
  await expect.poll(() => painted(page, 2, 0)).toBe(false)
})

test('undoing a layer change leaves the saved file as it was', async ({ page }) => {
  await openEditor(page)
  await paint(page, 5, 5)
  await expect.poll(() => storedProject(page)).toContain('#')
  const before = await storedProject(page)

  await addLayer(page)
  await expect.poll(() => storedProject(page)).not.toBe(before)
  await undo(page)
  await expect.poll(() => storedProject(page)).toBe(before)
})

test('undo and redo of a layer or frame change say what they did', async ({ page }) => {
  await openEditor(page)
  const notice = panel(page).locator('[aria-live="polite"][aria-atomic="true"]')

  await addLayer(page)
  await expect(notice).toHaveText('Layer added')
  await undo(page)
  await expect(notice).toHaveText('Undo: add layer')
  await redo(page)
  await expect(notice).toHaveText('Redo: add layer')

  await openAnimation(page)
  await panel(page).getByRole('button', { name: 'Create a new animation frame' }).click()
  await deleteFrame(page, 1)
  await undo(page)
  await expect(notice).toHaveText('Undo: delete frame')
  await redo(page)
  await expect(notice).toHaveText('Redo: delete frame')
})
