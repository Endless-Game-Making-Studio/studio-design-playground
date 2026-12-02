import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// The desktop start screen's language control and version (issue #44). On
// first run the language follows the system's, which the WebView reports as
// the browser's locale; once picked on the start screen, the choice sticks.
// Arabic (issue #64) changes the text only: the layout stays left to right.

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }

async function openTool(page: Page, newProject: string) {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: newProject })).toBeVisible({ timeout: 30_000 })
}

/** Where a heading's text starts on screen, whatever the width of its box. */
function textLeft(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    return range.getBoundingClientRect().left
  })
}

async function expectNoMirroring(page: Page) {
  await expect(page.locator('html')).not.toHaveAttribute('dir', 'rtl')
  await expect(page.locator('[dir="rtl"]')).toHaveCount(0)
  expect(await page.locator('.threadbare').first().evaluate(element => getComputedStyle(element).direction)).toBe('ltr')
}

test.describe('with an English system language', () => {
  test.use({ locale: 'en-US' })

  test('the tool starts in English', async ({ page }) => {
    await openTool(page, 'New project')
    await expect(page.getByRole('heading', { level: 1, name: 'New project' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Language' })).toHaveText(/English/)
  })

  test('switching the language changes the whole tool at once', async ({ page }) => {
    await openTool(page, 'New project')

    await page.getByRole('combobox', { name: 'Language' }).click()
    await page.getByRole('option', { name: 'Español' }).click()

    // The start screen, the tab bar and the button labels all switch together.
    await expect(page.getByRole('heading', { level: 1, name: 'Proyecto nuevo' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Proyecto nuevo' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Crear proyecto' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Idioma' })).toHaveText(/Español/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  })

  test('the choice survives a relaunch and wins over the system language', async ({ page }) => {
    await openTool(page, 'New project')
    await page.getByRole('combobox', { name: 'Language' }).click()
    await page.getByRole('option', { name: 'Español' }).click()
    await expect(page.getByRole('combobox', { name: 'Idioma' })).toBeVisible()

    await page.reload()
    await openTool(page, 'Proyecto nuevo')
    await expect(page.getByRole('heading', { level: 1, name: 'Proyecto nuevo' })).toBeVisible()
  })

  test('the language control can be used from the keyboard', async ({ page }) => {
    await openTool(page, 'New project')
    const control = page.getByRole('combobox', { name: 'Language' })
    await control.focus()
    await expect(control).toBeFocused()
    await page.keyboard.press('Enter')
    await page.getByRole('option', { name: 'Español' }).press('Enter')
    await expect(page.getByRole('combobox', { name: 'Idioma' })).toHaveText(/Español/)
  })

  test('the start screen shows the version the build was made with', async ({ page }) => {
    await openTool(page, 'New project')
    await expect(page.getByText(`Version ${version}`)).toBeVisible()
  })

  test('switching to Arabic changes the text but not the layout', async ({ page }) => {
    await openTool(page, 'New project')
    const englishHeading = await textLeft(page, 'h1')

    await page.getByRole('combobox', { name: 'Language' }).click()
    await expect(page.getByRole('option')).toHaveText([/English/, /Español/, /العربية/])
    await page.getByRole('option', { name: 'العربية' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'مشروع جديد' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'إنشاء مشروع' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'اللغة' })).toHaveText(/العربية/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')

    // No mirroring (spec #59): nothing turns right to left, and the heading's
    // text starts where the English one did.
    await expectNoMirroring(page)
    expect(Math.abs(await textLeft(page, 'h1') - englishHeading)).toBeLessThan(1)
  })

  test('Arabic is remembered across a relaunch', async ({ page }) => {
    await openTool(page, 'New project')
    await page.getByRole('combobox', { name: 'Language' }).click()
    await page.getByRole('option', { name: 'العربية' }).click()
    await expect(page.getByRole('combobox', { name: 'اللغة' })).toBeVisible()

    await page.reload()
    await openTool(page, 'مشروع جديد')
  })
})

test.describe('with an Arabic system language', () => {
  test.use({ locale: 'ar-EG' })

  test('the tool starts in Arabic, left to right', async ({ page }) => {
    await openTool(page, 'مشروع جديد')
    await expect(page.getByRole('combobox', { name: 'اللغة' })).toHaveText(/العربية/)
    await expect(page.getByText(`الإصدار ${version}`)).toBeVisible()
    await expectNoMirroring(page)
  })

  test('Arabic text renders in Changa and Noto Sans Arabic, from the bundle', async ({ page }) => {
    await openTool(page, 'مشروع جديد')

    // The stacks: Arabic letters fall through Jersey 25 and Inter (which have
    // none) to the Arabic faces, so digits and Latin keep the English ones.
    const stacks = await page.evaluate(() => {
      const families = (element: Element | null) => element ? getComputedStyle(element).fontFamily.split(',').map(f => f.replace(/["']/g, '').trim()) : []
      return { heading: families(document.querySelector('h1')).slice(0, 2), body: families(document.querySelector('[role="tabpanel"] p')).slice(0, 2) }
    })
    expect(stacks.heading).toEqual(['Jersey 25', 'Changa'])
    expect(stacks.body).toEqual(['Inter', 'Noto Sans Arabic'])

    // The page's own Arabic text is what asks for the faces; the run's proxy
    // fails it if they came from anywhere but the bundle.
    await expect.poll(() => page.evaluate(() => [...document.fonts]
      .filter(face => face.status === 'loaded')
      .map(face => face.family.replace(/["']/g, '')))).toEqual(expect.arrayContaining(['Changa', 'Noto Sans Arabic']))
  })
})

test.describe('with a Spanish system language', () => {
  test.use({ locale: 'es-ES' })

  test('the tool starts in Spanish', async ({ page }) => {
    await openTool(page, 'Proyecto nuevo')
    await expect(page.getByRole('heading', { level: 1, name: 'Proyecto nuevo' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Idioma' })).toHaveText(/Español/)
    await expect(page.getByText(`Versión ${version}`)).toBeVisible()
  })
})

test.describe('with another system language', () => {
  test.use({ locale: 'fr-FR' })

  test('the tool starts in English', async ({ page }) => {
    await openTool(page, 'New project')
    await expect(page.getByRole('combobox', { name: 'Language' })).toHaveText(/English/)
  })
})
