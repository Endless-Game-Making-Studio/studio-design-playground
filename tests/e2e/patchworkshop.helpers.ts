import { expect, type Page } from '@playwright/test'

export const TOOL = '/make/patchworkshop'

/** Opens PatchWorkShop with an editor in front. Ticket 04 makes it create a project first. */
export async function openEditor(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByLabel('PatchWorkShop composition canvas')).toBeVisible({ timeout: 30_000 })
}

/** Adds the first piece with this name, found through the library's search. */
export async function addAsset(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Search assets…' }).fill(name)
  await page.getByRole('button', { name: `Add ${name} to canvas`, exact: true }).first().click()
}
