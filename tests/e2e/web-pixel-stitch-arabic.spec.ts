import { expect, test, type Page } from '@playwright/test'

// Arabic on the web (issue #64): picked from the account menu like the other
// languages. Pixel Stitch is translated; the layout doesn't mirror, and the
// platform around it keeps its English copy.

async function openToolInArabic(page: Page) {
  await page.goto('/make/pixel-stitch')
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'العربية' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'مشروع جديد' })).toBeVisible()
}

test('Arabic translates the tool without mirroring it', async ({ page }) => {
  await page.goto('/make/pixel-stitch')
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  const englishCreate = await page.getByRole('button', { name: 'Create project' }).boundingBox()

  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'العربية' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'مشروع جديد' })).toBeVisible()
  const arabicCreate = await page.getByRole('button', { name: 'إنشاء مشروع' }).boundingBox()
  // The button keeps its corner: its right edge stays put however wide the
  // Arabic label makes it.
  expect(Math.abs(arabicCreate!.x + arabicCreate!.width - (englishCreate!.x + englishCreate!.width))).toBeLessThan(1)

  await expect(page.locator('html')).not.toHaveAttribute('dir', 'rtl')
  await expect(page.locator('[dir="rtl"]')).toHaveCount(0)
  const tool = page.locator('.threadbare').first()
  await expect(tool).toHaveAttribute('lang', 'ar')
  expect(await tool.evaluate(element => getComputedStyle(element).direction)).toBe('ltr')

  // The platform's own copy has no Arabic yet and falls back to English.
  await expect(page.getByRole('button', { name: 'Change language' })).toBeVisible()
})

test('Arabic text in the tool loads Changa and Noto Sans Arabic', async ({ page }) => {
  await openToolInArabic(page)
  await expect.poll(() => page.evaluate(() => [...document.fonts]
    .filter(face => face.status === 'loaded')
    .map(face => face.family.replace(/["']/g, ''))), { timeout: 15_000 }).toEqual(expect.arrayContaining(['Changa', 'Noto Sans Arabic']))
})

test('pages outside the tool load no Arabic typeface', async ({ page }) => {
  await openToolInArabic(page)
  await page.goto('/make/melody-loom')
  await page.evaluate(() => document.fonts.ready)
  const loaded = await page.evaluate(() => [...document.fonts]
    .filter(face => face.status === 'loaded')
    .map(face => face.family.replace(/["']/g, '')))
  expect(loaded).not.toContain('Changa')
  expect(loaded).not.toContain('Noto Sans Arabic')
})

test('a quick click on a hold-to-delete button gives the hint in Arabic', async ({ page }) => {
  await page.goto('/make/pixel-stitch')
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Create project' }).click()
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'العربية' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'مشروع جديد' })).toBeVisible()

  await page.getByRole('button', { name: 'حذف Untitled 1', exact: true }).click()
  await expect(page.locator('[data-slot="content"]').filter({ hasText: 'اضغط مع الاستمرار للحذف' })).toBeVisible()
})
