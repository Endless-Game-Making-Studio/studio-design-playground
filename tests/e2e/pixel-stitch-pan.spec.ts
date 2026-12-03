import { expect, test, type Page } from '@playwright/test'

// Dragging with the middle mouse button pans the board, as in Piskel, without
// painting on its way past.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'

const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')

async function openZoomedEditor(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Create project' }).click()
  const board = panel(page).locator('main canvas')
  await expect(board).toBeVisible()
  // Zoom in with the wheel until the board overflows the area and can scroll.
  await board.hover()
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -400)
  return board
}

const area = (page: Page) => panel(page).locator('main canvas').locator('xpath=ancestor::div[contains(@class,"overflow-auto")][1]')

const scroll = (page: Page) => area(page).evaluate(el => ({ left: el.scrollLeft, top: el.scrollTop }))

// Painted cells in the first frame, as autosave writes them. Autosave waits a
// second after the last change, so callers wait or poll.
const paintedPixels = (page: Page) =>
  page.evaluate(() => {
    const [entry] = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string }[]
    const raw = entry ? localStorage.getItem(`pixel-stitch-project:${entry.id}`) : null
    if (!raw) return 0
    const project = JSON.parse(raw) as { frames: { layers: { data: (string | null)[][] }[] }[] }
    return project.frames[0]!.layers.flatMap(layer => layer.data.flat()).filter(cell => cell && cell !== 'transparent').length
  })

test('dragging with the middle button pans the board and paints nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openZoomedEditor(page)

  const before = await scroll(page)
  const box = (await area(page).boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2

  await page.mouse.move(x, y)
  await page.mouse.down({ button: 'middle' })
  await page.mouse.move(x - 120, y - 80, { steps: 6 })
  await page.mouse.up({ button: 'middle' })

  const after = await scroll(page)
  expect(after.left).toBeGreaterThan(before.left + 60)
  expect(after.top).toBeGreaterThan(before.top + 40)
  await page.waitForTimeout(1500)
  expect(await paintedPixels(page)).toBe(0)
})

test('the left button still paints after a middle-button pan', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openZoomedEditor(page)

  const box = (await area(page).boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down({ button: 'middle' })
  await page.mouse.move(x - 40, y, { steps: 3 })
  await page.mouse.up({ button: 'middle' })

  await page.mouse.click(x, y)
  await expect.poll(() => paintedPixels(page)).toBeGreaterThan(0)
})
