import { expect, test, type Page } from '@playwright/test'
import { setShell, withFakeShell } from './fakeShell'

// Import → Image of another size (issue #73) through the desktop host's Open
// window: the file name the project gets comes from the shell, not from a
// browser file input.

const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}, `) })
const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')

test.use({ locale: 'en-US' })
test.beforeEach(({ page }) => withFakeShell(page))

test('a 64 × 64 image from the Open window opens as a new project named after the file', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(tab(page, 'Untitled 1')).toHaveAttribute('aria-selected', 'true')

  const png = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    canvas.getContext('2d')!.fillRect(0, 0, 64, 64)
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/png'))
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  })
  await setShell(page, { open: { name: 'Hero idle.png', bytes: png } })

  await panel(page).getByRole('button', { name: 'Import' }).click()
  await page.getByRole('menuitem', { name: /Image/ }).click()
  const window = page.getByRole('dialog', { name: 'Import image' })
  await expect(window.getByText('Hero idle.png')).toBeVisible()
  await window.getByRole('button', { name: 'Open as new project' }).click()

  await expect(tab(page, 'Hero idle')).toHaveAccessibleName('Hero idle, 64×64')
  await expect(tab(page, 'Hero idle')).toHaveAttribute('aria-selected', 'true')
  await expect(panel(page).getByText('Opened Hero idle.png as a new 64 × 64 project')).toBeVisible()
})
