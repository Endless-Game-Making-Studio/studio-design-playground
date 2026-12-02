import { expect, test, type Page } from '@playwright/test'

// The right column on a common laptop window with the animation drawer open:
// Layers has to stay reachable and clickable, whatever the column has to
// scroll to show it.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'

const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')

async function openEditorWithDrawer(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('button', { name: 'New project' })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(panel(page).locator('main canvas')).toBeVisible()
  await panel(page).getByRole('button', { name: /Animation/, expanded: false }).click()
  await expect(panel(page).getByRole('button', { name: /Animation/, expanded: true })).toBeVisible()
}

test('with the animation drawer open on a 1280×800 window, Layers can be scrolled to and used', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditorWithDrawer(page)

  // The wheel, not a scroll from script: a column that clips instead of
  // scrolling can still be moved by script, but not by the artist.
  await panel(page).getByRole('heading', { name: 'Colour' }).hover()
  await page.mouse.wheel(0, 2000)

  const add = panel(page).getByRole('button', { name: 'Add', exact: true }).first()
  await expect(add).toBeInViewport()
  await add.click()

  await expect(panel(page).getByRole('button', { name: 'Rename Layer 2', exact: true })).toBeInViewport()
  await expect(panel(page).getByRole('button', { name: 'Rename Layer 1', exact: true })).toBeInViewport()
})
