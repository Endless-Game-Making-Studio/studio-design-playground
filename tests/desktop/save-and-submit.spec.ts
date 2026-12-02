import { expect, test, type Page } from '@playwright/test'
import { calls, setShell, withFakeShell } from './fakeShell'

// Save → Save & Submit inside the desktop shell (issue #63). The PNG goes
// through the system's Save window like any export, and Endless Studios opens
// in the system's browser through the shell, never inside the app's window.
// The shell itself is stood in for (./fakeShell.ts); that the real one opens
// the browser is checked by hand.

const STUDIO = 'https://studio.endlessstudios.com'
const PNG_TYPE = { description: 'PNG image', extensions: ['png'] }

const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')

async function openToolWithProject(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(panel(page).locator('main canvas')).toBeVisible()
}

async function saveAndSubmit(page: Page) {
  await panel(page).getByRole('button', { name: 'Save' }).click()
  await page.getByRole('menuitem', { name: /^Save & Submit to Endless Studios/ }).click()
}

test.use({ locale: 'en-US' })
test.beforeEach(({ page }) => withFakeShell(page))

test('saves the frame through the Save window, then asks the shell to open Endless Studios', async ({ page, context }) => {
  await openToolWithProject(page)
  let tabs = 0
  context.on('page', () => tabs++)

  await saveAndSubmit(page)
  await expect(panel(page).getByText('Image saved, opening Endless Studios')).toBeVisible()

  expect(await calls(page, 'save_dialog')).toEqual([{ suggestedName: 'pixel-art-frame-1.png', types: [PNG_TYPE] }])
  const written = await page.evaluate(() => window.__shell.written)
  expect(written.map(bytes => bytes.slice(1, 4))).toEqual([[0x50, 0x4E, 0x47]])
  expect(await calls(page, 'open_url')).toEqual([{ url: STUDIO }])
  // The link goes out only after the file is written, and through the shell:
  // the app makes no window or tab of its own.
  const order = await page.evaluate(() => window.__shell.calls.map(call => call.command))
  expect(order.filter(command => ['save_dialog', 'write_saved_file', 'open_url'].includes(command)))
    .toEqual(['save_dialog', 'write_saved_file', 'open_url'])
  expect(tabs).toBe(0)
  expect(page.url()).not.toContain('endlessstudios.com')
})

test('cancelling the Save window opens nothing', async ({ page }) => {
  await openToolWithProject(page)
  await setShell(page, { save: 'cancel' })

  await saveAndSubmit(page)
  await expect.poll(() => calls(page, 'save_dialog')).toHaveLength(1)

  expect(await calls(page, 'write_saved_file')).toHaveLength(0)
  expect(await calls(page, 'open_url')).toHaveLength(0)
  await expect(panel(page).getByText('Image saved, opening Endless Studios')).toBeHidden()
})

test('a file the shell can\'t write opens nothing and says so', async ({ page }) => {
  await openToolWithProject(page)
  await setShell(page, { save: 'unwritable' })

  await saveAndSubmit(page)
  await expect(panel(page).getByText('Couldn\'t save the file there. Pick another folder, or check that there\'s free space.')).toBeVisible()
  expect(await calls(page, 'open_url')).toHaveLength(0)
})

test('a browser that doesn\'t open says where to go', async ({ page }) => {
  await openToolWithProject(page)
  await setShell(page, { link: 'fail' })

  await saveAndSubmit(page)
  await expect(panel(page).getByText('Image saved, but Endless Studios didn\'t open. Go to studio.endlessstudios.com to submit it.')).toBeVisible()
})

test.describe('in Spanish', () => {
  test.use({ locale: 'es-ES' })

  test('the item and its notice are in Spanish', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Crear proyecto' }).click()

    await panel(page).getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('menuitem').first()).toHaveText(/^Guardar y enviar a Endless Studios/)
    await page.getByRole('menuitem').first().click()
    await expect(panel(page).getByText('Imagen guardada, abriendo Endless Studios')).toBeVisible()
  })
})
