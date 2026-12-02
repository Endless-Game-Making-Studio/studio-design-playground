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

test('with the animation drawer open on a 1280×800 window, Add in Layers still adds a layer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEditorWithDrawer(page)

  await panel(page).getByRole('button', { name: 'Add', exact: true }).first().click()

  // A column that clips instead of scrolling leaves these under the drawer.
  await expect(panel(page).getByRole('button', { name: 'Rename Layer 2', exact: true })).toBeInViewport()
  await expect(panel(page).getByRole('button', { name: 'Rename Layer 1', exact: true })).toBeInViewport()
})
