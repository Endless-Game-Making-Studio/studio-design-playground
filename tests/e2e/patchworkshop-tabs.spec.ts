import { expect, test, type Page } from '@playwright/test'
import { addAsset, createProject, openTool, panel, storedProject, tab } from './patchworkshop.helpers'

// The tab rules PatchWorkShop shares with Pixel Stitch through the project
// tabs seam, and what each open tab keeps while another is in front.

const layerName = (page: Page, name: string) => panel(page).getByRole('button', { name: `Select ${name}`, exact: true })
const plus = (page: Page) => page.getByRole('button', { name: 'New project', exact: true })
const newTab = (page: Page) => page.getByRole('tab', { name: 'New project', exact: true })
const closeNewTab = (page: Page) => page.getByRole('button', { name: 'Close the new project tab' })
const zoom = (page: Page) => panel(page).getByTestId('zoom-readout')

test('switching tabs keeps each tab\'s zoom and undo history', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'House A')
  await addAsset(page, 'Blue House')
  await expect(layerName(page, 'Blue House')).toBeVisible()
  const startZoom = await zoom(page).textContent()
  await panel(page).getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect(zoom(page)).not.toHaveText(startZoom!)
  const zoomedA = await zoom(page).textContent()

  await plus(page).click()
  await createProject(page, 'House B')
  await expect(zoom(page)).toHaveText(startZoom!)

  await tab(page, 'House A').click()
  await expect(zoom(page)).toHaveText(zoomedA!)
  await expect(layerName(page, 'Blue House')).toBeVisible()

  // The undo history from before the switch is still there.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(layerName(page, 'Blue House')).toHaveCount(0)
  await expect.poll(async () => (await storedProject(page, 'House A'))?.layers.length).toBe(0)
})

test('the new-project tab can be closed only when another tab is open', async ({ page }) => {
  await openTool(page)
  // Closing the project the first visit made leaves only the new-project tab.
  await page.getByRole('button', { name: 'Close Untitled 1' }).click()
  await expect(newTab(page)).toHaveAttribute('aria-selected', 'true')
  await expect(closeNewTab(page)).toHaveCount(0)
  await expect(plus(page)).toHaveCount(0)

  await createProject(page, 'House A')
  await expect(newTab(page)).toHaveCount(0)
  await expect(plus(page)).toBeVisible()

  await plus(page).click()
  await createProject(page, 'House B')
  await tab(page, 'House A').click()

  // "+" from House A: closing the new-project tab goes back to House A, not
  // to the last tab in the strip.
  await plus(page).click()
  await expect(closeNewTab(page)).toBeVisible()
  await closeNewTab(page).click()
  await expect(tab(page, 'House A')).toHaveAttribute('aria-selected', 'true')
  await expect(newTab(page)).toHaveCount(0)
})

test('closing every tab returns to the start screen and keeps the projects', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'House A')
  await addAsset(page, 'Blue House')

  await page.getByRole('button', { name: 'Close House A' }).click()
  // "Untitled 1", the project the first visit made, is the last tab.
  await page.getByRole('button', { name: 'Close Untitled 1' }).click()
  await expect(newTab(page)).toHaveAttribute('aria-selected', 'true')
  await expect(closeNewTab(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Open House A', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open Untitled 1', exact: true })).toBeVisible()
  expect((await storedProject(page, 'House A'))?.layers.length).toBe(1)
})
