import { expect, test, type Page, type Request, type WebSocketRoute } from '@playwright/test'
import { addAsset, openEditor } from './patchworkshop.helpers'

// Fray's End on the old app's Supabase backend (issue #95). The test server
// runs without the backend configured, so each test writes a stand-in URL and
// key into the page's runtime config and answers that URL itself: these tests
// check what the app sends, and never reach the real town.

const TOWN = '/make/patchworkshop/frays-end'
const BACKEND = 'https://frays-end.test'
const KEY = 'test-publishable-key'
const ACCESS_CODE = 'OLD-TOWN-CODE'
const ADMIN_CODE = 'OLD-ADMIN-CODE'
const OTHER_SESSION = 'someone-else'
const SESSION_STORAGE_KEY = 'frays-end-session-id'

// A 1 × 1 opaque PNG, for houses the test puts on the map itself.
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

interface Row {
  id: string
  session_id: string
  image_path: string
  position_x: number
  position_y: number
  created_at: string
}

interface Sent {
  method: string
  path: string
  query: URLSearchParams
  headers: Record<string, string>
  body: Buffer | null
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS'
}

/** A stand-in for the old app's Supabase project, held in the test. */
class Backend {
  rows: Row[] = []
  images = new Map<string, Buffer>()
  sent: Sent[] = []
  sockets: WebSocketRoute[] = []
  joins: Record<string, unknown>[] = []
  private created = 0

  constructor(private page: Page) {}

  async install({ realtime = true } = {}) {
    // The page's runtime config, as the server rendered it with nothing set.
    await this.page.route(url => url.pathname.startsWith('/make/patchworkshop'), async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback()
      const response = await route.fetch()
      const html = await response.text()
      const empty = 'fraysEndUrl:"",fraysEndKey:""'
      if (!html.includes(empty)) throw new Error('The test server has a Fray\'s End backend configured')
      await route.fulfill({ response, body: html.replace(empty, `fraysEndUrl:"${BACKEND}",fraysEndKey:"${KEY}"`) })
    })
    await this.page.route(`${BACKEND}/**`, route => this.answer(route.request()).then(answer => route.fulfill(answer)))
    await this.page.routeWebSocket(/frays-end\.test\/realtime\/v1\/websocket/, (ws) => {
      this.sockets.push(ws)
      if (!realtime) {
        ws.close()
        return
      }
      ws.onMessage((message) => {
        const parsed = JSON.parse(String(message)) as { topic: string, event: string, ref: string, payload: Record<string, unknown> }
        if (parsed.event === 'phx_join') {
          this.joins.push({ ...parsed, url: ws.url() })
          ws.send(JSON.stringify({ topic: parsed.topic, event: 'phx_reply', ref: parsed.ref, payload: { status: 'ok', response: { postgres_changes: [{ id: 1, event: '*', schema: 'public', table: 'frays_end_sprites' }] } } }))
        }
      })
    })
  }

  addRow(sessionId: string, position = { x: 0, y: 0 }) {
    this.created += 1
    const row: Row = {
      id: `row-${this.created}`,
      session_id: sessionId,
      image_path: `${sessionId}-${this.created}.png`,
      position_x: position.x,
      position_y: position.y,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, this.created)).toISOString()
    }
    this.rows.push(row)
    this.images.set(row.image_path, DOT)
    return row
  }

  /** What the realtime server sends when a row changes. */
  announce(type: 'INSERT' | 'UPDATE' | 'DELETE', record: Row) {
    for (const ws of this.sockets) {
      ws.send(JSON.stringify({ topic: 'realtime:frays-end-sprites', event: 'postgres_changes', ref: null, payload: { ids: [1], data: { type, schema: 'public', table: 'frays_end_sprites', record, old_record: { id: record.id } } } }))
    }
  }

  requests(method: string, path: string) {
    return this.sent.filter(request => request.method === method && request.path.startsWith(path))
  }

  private async answer(request: Request) {
    const url = new URL(request.url())
    if (request.method() === 'OPTIONS') return { status: 204, headers: CORS }
    const sent: Sent = { method: request.method(), path: url.pathname, query: url.searchParams, headers: await request.allHeaders(), body: request.postDataBuffer() }
    this.sent.push(sent)
    const json = (status: number, data: unknown) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(data) })
    const body = () => JSON.parse(sent.body!.toString('utf8'))

    if (sent.method === 'POST' && sent.path === '/functions/v1/verify-access-code') {
      return json(200, { valid: body().code === ACCESS_CODE })
    }
    if (sent.method === 'POST' && sent.path === '/functions/v1/clear-frays-end') {
      if (body().code !== ADMIN_CODE) return json(403, { success: false, error: 'Invalid access code' })
      this.rows = []
      return json(200, { success: true })
    }
    if (sent.path.startsWith('/storage/v1/object/public/sprites/')) {
      const image = this.images.get(decodeURIComponent(sent.path.split('/').pop()!))
      return image ? { status: 200, headers: { ...CORS, 'content-type': 'image/png' }, body: image } : json(404, {})
    }
    if (sent.method === 'POST' && sent.path.startsWith('/storage/v1/object/sprites/')) {
      this.images.set(decodeURIComponent(sent.path.split('/').pop()!), sent.body!)
      return json(200, { Key: sent.path.replace('/storage/v1/object/', '') })
    }
    if (sent.path === '/rest/v1/frays_end_sprites') {
      if (sent.method === 'GET') return json(200, this.rows)
      if (sent.method === 'POST') {
        const insert = body() as Pick<Row, 'session_id' | 'image_path' | 'position_x' | 'position_y'>
        this.created += 1
        const row: Row = { id: `row-${this.created}`, created_at: new Date().toISOString(), ...insert }
        this.rows.push(row)
        return json(201, [row])
      }
      if (sent.method === 'PATCH') {
        const id = sent.query.get('id')?.replace('eq.', '')
        const session = sent.query.get('session_id')?.replace('eq.', '')
        const change = body() as Pick<Row, 'position_x' | 'position_y'>
        this.rows = this.rows.map(row => row.id === id && row.session_id === session ? { ...row, ...change } : row)
        return { status: 204, headers: CORS }
      }
    }
    return json(404, { message: 'Not part of the stand-in backend' })
  }
}

const yourHouse = (page: Page) => page.getByRole('button', { name: 'Your house', exact: true })
const otherHouses = (page: Page) => page.getByRole('img', { name: 'A house', exact: true })

function expectAuthorised(request: Sent) {
  expect(request.headers.apikey).toBe(KEY)
  expect(request.headers.authorization).toBe(`Bearer ${KEY}`)
}

async function openTown(page: Page) {
  await page.goto(TOWN)
  await expect(page.getByTestId('house-count')).toBeVisible({ timeout: 30_000 })
}

test('adding, listing, moving and clearing go to the old app\'s backend', async ({ page }) => {
  const backend = new Backend(page)
  await backend.install()

  await openEditor(page)
  await addAsset(page, 'Blue House')
  await page.locator('[role="tabpanel"]:visible').getByRole('button', { name: 'Add to Fray\'s End', exact: true }).click()
  const window = page.getByRole('dialog', { name: 'Access code' })
  const field = window.getByRole('textbox', { name: 'Access code' })
  const enter = window.getByRole('button', { name: 'Enter Fray\'s End', exact: true })

  // The code goes to the verify function, trimmed, as the old app sent it.
  await field.fill(' wrong ')
  await enter.click()
  await expect(window).toContainText('That code didn\'t work. Check it with your group leader.')
  const [check] = backend.requests('POST', '/functions/v1/verify-access-code')
  expect(JSON.parse(check!.body!.toString('utf8'))).toEqual({ code: 'wrong' })
  expectAuthorised(check!)
  expect(backend.requests('POST', '/storage/v1/object/sprites/')).toHaveLength(0)

  await field.fill(ACCESS_CODE)
  await enter.click()
  await expect(page).toHaveURL(TOWN)
  await expect(yourHouse(page)).toBeVisible()

  // The PNG goes to the `sprites` bucket, named after this browser's session.
  const sessionId = await page.evaluate(key => localStorage.getItem(key), SESSION_STORAGE_KEY)
  expect(sessionId).toBeTruthy()
  const [upload] = backend.requests('POST', '/storage/v1/object/sprites/')
  expectAuthorised(upload!)
  expect(upload!.headers['content-type']).toBe('image/png')
  expect(upload!.body!.subarray(1, 4).toString('ascii')).toBe('PNG')
  const imagePath = decodeURIComponent(upload!.path.split('/').pop()!)
  expect(imagePath).toMatch(new RegExp(`^${sessionId}-\\d+\\.png$`))

  // Then a row at the map's centre, owned by that session.
  const [insert] = backend.requests('POST', '/rest/v1/frays_end_sprites')
  expectAuthorised(insert!)
  expect(insert!.headers.prefer).toBe('return=representation')
  expect(JSON.parse(insert!.body!.toString('utf8'))).toEqual({ session_id: sessionId, image_path: imagePath, position_x: 0, position_y: 0 })

  // The town lists every row, oldest first, and shows the image from storage.
  const [list] = backend.requests('GET', '/rest/v1/frays_end_sprites')
  expectAuthorised(list!)
  expect(list!.query.get('select')).toBe('*')
  expect(list!.query.get('order')).toBe('created_at.asc')
  await expect(yourHouse(page).locator('img')).toHaveAttribute('src', `${BACKEND}/storage/v1/object/public/sprites/${imagePath}`)
  await expect(page.getByTestId('house-count')).toHaveText('1 house placed')

  // A move updates only this session's row.
  await yourHouse(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => backend.requests('PATCH', '/rest/v1/frays_end_sprites').length).toBe(1)
  const [move] = backend.requests('PATCH', '/rest/v1/frays_end_sprites')
  expectAuthorised(move!)
  expect(move!.query.get('id')).toBe(`eq.${backend.rows[0]!.id}`)
  expect(move!.query.get('session_id')).toBe(`eq.${sessionId}`)
  expect(JSON.parse(move!.body!.toString('utf8'))).toEqual({ position_x: 4, position_y: 0 })

  // The clear function answers a wrong admin code with 403.
  await page.getByRole('button', { name: 'Clear the map', exact: true }).click()
  const clearWindow = page.getByRole('dialog', { name: 'Clear the map' })
  await clearWindow.getByRole('textbox', { name: 'Admin code' }).fill('nope')
  await clearWindow.getByRole('button', { name: 'Clear the map', exact: true }).click()
  await expect(clearWindow).toContainText('That code didn\'t work.')
  expect(backend.rows).toHaveLength(1)

  await clearWindow.getByRole('textbox', { name: 'Admin code' }).fill(ADMIN_CODE)
  await clearWindow.getByRole('button', { name: 'Clear the map', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByTestId('house-count')).toHaveText('No houses yet')
  const clears = backend.requests('POST', '/functions/v1/clear-frays-end')
  expect(clears.map(request => JSON.parse(request.body!.toString('utf8')))).toEqual([{ code: 'nope' }, { code: ADMIN_CODE }])
  expectAuthorised(clears[1]!)
})

test('someone else\'s houses show, can\'t be moved, and appear live', async ({ page }) => {
  const backend = new Backend(page)
  await backend.install()
  backend.addRow(OTHER_SESSION, { x: -200, y: 100 })

  await openTown(page)
  await expect(otherHouses(page)).toHaveCount(1)
  await expect(yourHouse(page)).toHaveCount(0)
  await expect(page.getByTestId('town-hint')).toHaveText('Drag to look around · Scroll to zoom')

  // Joined to the table's changes, as the old app's channel was.
  await expect.poll(() => backend.joins.length).toBe(1)
  const join = backend.joins[0] as { topic: string, url: string, payload: { access_token: string, config: { postgres_changes: unknown[] } } }
  expect(join.topic).toBe('realtime:frays-end-sprites')
  expect(join.url).toBe(`wss://frays-end.test/realtime/v1/websocket?apikey=${KEY}&vsn=1.0.0`)
  expect(join.payload.access_token).toBe(KEY)
  expect(join.payload.config.postgres_changes).toEqual([{ event: '*', schema: 'public', table: 'frays_end_sprites' }])

  backend.announce('INSERT', backend.addRow(OTHER_SESSION, { x: 300, y: -50 }))
  await expect(otherHouses(page)).toHaveCount(2)
  await expect(page.getByTestId('house-count')).toHaveText('2 houses placed')

  // A house of yours, by session id, can be moved; the others can't.
  const sessionId = await page.evaluate(key => localStorage.getItem(key), SESSION_STORAGE_KEY)
  backend.announce('INSERT', backend.addRow(sessionId!))
  await expect(yourHouse(page)).toHaveCount(1)
  await expect(otherHouses(page)).toHaveCount(2)
})

test('without the live connection, the town is fetched again every few seconds', async ({ page }) => {
  const backend = new Backend(page)
  await backend.install({ realtime: false })

  await openTown(page)
  await expect(page.getByTestId('house-count')).toHaveText('No houses yet')
  backend.addRow(OTHER_SESSION)
  await expect(otherHouses(page)).toHaveCount(1, { timeout: 15_000 })
})
