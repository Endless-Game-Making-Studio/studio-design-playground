import type { FraysEndAdapter, FraysEndSprite } from './fraysEnd'
import type { Point } from './types'

/**
 * Fray's End on the old PatchWorkShop's Supabase project: the same town, the
 * same access and admin codes. Every call mirrors what the old app sent
 * through supabase-js, with plain `fetch` so no SDK ships with the tool.
 */

export interface FraysEndBackend {
  // The project's base URL, e.g. https://<ref>.supabase.co
  url: string
  // The publishable (anon) key: it is public by design, the database's row
  // rules decide what it may do.
  key: string
}

// The old app's storage key. Storage is per origin, so houses added from the
// old app's site don't count as yours here.
export const FRAYS_END_SESSION_KEY = 'frays-end-session-id'

const BUCKET = 'sprites'
const TABLE = 'frays_end_sprites'
const CHANNEL = 'frays-end-sprites'
// Phoenix closes a socket that stays quiet for 60 s; supabase-js beats every 25 s.
const HEARTBEAT_MS = 25_000
// When the live socket can't be used, the list is fetched again this often.
export const FRAYS_END_POLL_MS = 5_000
// Several changes in a row (the admin clear deletes every row) cost one fetch.
const REFRESH_DELAY_MS = 150

interface SpriteRow {
  id: string
  session_id: string
  image_path: string
  position_x: number
  position_y: number
  created_at: string
}

type SessionStorage = Pick<Storage, 'getItem' | 'setItem'>

export class FraysEndRequestError extends Error {
  constructor(readonly status: number, what: string) {
    super(`Fray's End ${what} failed (${status})`)
  }
}

export function createSupabaseFraysEnd(backend: FraysEndBackend, storage?: SessionStorage): FraysEndAdapter {
  const base = backend.url.replace(/\/+$/, '')
  const store = () => storage ?? localStorage

  // As useSessionId in the old app: one id per browser, made on first use.
  function sessionId() {
    let id = store().getItem(FRAYS_END_SESSION_KEY)
    if (!id) {
      id = crypto.randomUUID()
      store().setItem(FRAYS_END_SESSION_KEY, id)
    }
    return id
  }

  const authHeaders = (): Record<string, string> => ({
    apikey: backend.key,
    Authorization: `Bearer ${backend.key}`
  })

  async function request(path: string, init: RequestInit, what: string) {
    const response = await fetch(`${base}${path}`, { ...init, headers: { ...authHeaders(), ...init.headers } })
    if (!response.ok) throw new FraysEndRequestError(response.status, what)
    return response
  }

  function publicUrl(imagePath: string) {
    return `${base}/storage/v1/object/public/${BUCKET}/${imagePath.split('/').map(encodeURIComponent).join('/')}`
  }

  const toSprite = (row: SpriteRow, mine: string): FraysEndSprite => ({
    id: row.id,
    imageUrl: publicUrl(row.image_path),
    position: { x: row.position_x, y: row.position_y },
    mine: row.session_id === mine
  })

  async function listSprites() {
    const response = await request(`/rest/v1/${TABLE}?select=*&order=created_at.asc`, { method: 'GET' }, 'list')
    const rows = await response.json() as SpriteRow[]
    const mine = sessionId()
    return rows.map(row => toSprite(row, mine))
  }

  return {
    async verifyAccessCode(code) {
      const response = await request('/functions/v1/verify-access-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() })
      }, 'code check')
      const data = await response.json() as { valid?: boolean }
      return data.valid === true
    },

    // The old backend has no way to check the code on upload: the storage and
    // table rules let anyone add a house, so the check before this one is all
    // there is. The code is accepted to keep the adapter's contract.
    async uploadSprite(image, _accessCode) {
      const mine = sessionId()
      const imagePath = `${mine}-${Date.now()}.png`
      await request(`/storage/v1/object/${BUCKET}/${encodeURIComponent(imagePath)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png', 'cache-control': 'max-age=3600', 'x-upsert': 'false' },
        body: image
      }, 'upload')
      const response = await request(`/rest/v1/${TABLE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
        body: JSON.stringify({ session_id: mine, image_path: imagePath, position_x: 0, position_y: 0 })
      }, 'insert')
      const [row] = await response.json() as SpriteRow[]
      if (!row) throw new FraysEndRequestError(response.status, 'insert')
      return toSprite(row, mine)
    },

    listSprites,

    // The table lets anyone update any row; matching the session id too, as
    // the old app did, keeps a stray call off someone else's house.
    async moveSprite(id, position: Point) {
      const query = `id=eq.${encodeURIComponent(id)}&session_id=eq.${encodeURIComponent(sessionId())}`
      await request(`/rest/v1/${TABLE}?${query}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ position_x: position.x, position_y: position.y })
      }, 'move')
    },

    async clearSprites(adminCode) {
      const response = await fetch(`${base}/functions/v1/clear-frays-end`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: adminCode.trim() })
      })
      // The function answers a wrong admin code with 403.
      if (response.status === 403) return false
      if (!response.ok) throw new FraysEndRequestError(response.status, 'clear')
      const data = await response.json() as { success?: boolean }
      return data.success === true
    },

    watchSprites(onChange) {
      return watchTown(base, backend.key, listSprites, onChange)
    }
  }
}

/**
 * Live updates, as the old app's realtime channel: a Phoenix socket joined to
 * the table's changes. Any change fetches the whole list again rather than
 * patching it, so the result is always what the table holds. If the socket
 * can't be opened or drops, the list is fetched every few seconds instead.
 */
function watchTown(base: string, key: string, list: () => Promise<FraysEndSprite[]>, onChange: (sprites: FraysEndSprite[]) => void) {
  let stopped = false
  let socket: WebSocket | null = null
  let heartbeat: ReturnType<typeof setInterval> | undefined
  let poll: ReturnType<typeof setInterval> | undefined
  let pending: ReturnType<typeof setTimeout> | undefined
  let ref = 0

  function refresh() {
    clearTimeout(pending)
    pending = setTimeout(async () => {
      try {
        const sprites = await list()
        if (!stopped) onChange(sprites)
      } catch {
        // A failed refresh keeps the map as it is; the next change tries again.
      }
    }, REFRESH_DELAY_MS)
  }

  function fallBackToPolling() {
    clearInterval(heartbeat)
    if (stopped || poll) return
    poll = setInterval(refresh, FRAYS_END_POLL_MS)
  }

  const send = (message: object) => socket?.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message))
  const topic = `realtime:${CHANNEL}`

  try {
    const wsUrl = `${base.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`
    socket = new WebSocket(wsUrl)
  } catch {
    fallBackToPolling()
  }

  if (socket) {
    socket.addEventListener('open', () => {
      ref += 1
      send({
        topic,
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: '' },
            postgres_changes: [{ event: '*', schema: 'public', table: TABLE }],
            private: false
          },
          access_token: key
        },
        ref: String(ref),
        join_ref: String(ref)
      })
      heartbeat = setInterval(() => {
        ref += 1
        send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref) })
      }, HEARTBEAT_MS)
    })
    socket.addEventListener('message', (event) => {
      let message: { topic?: string, event?: string, payload?: { status?: string } }
      try {
        message = JSON.parse(String(event.data))
      } catch {
        return
      }
      if (message.topic !== topic) return
      if (message.event === 'postgres_changes') refresh()
      else if (message.event === 'phx_reply' && message.payload?.status === 'error') socket?.close()
      else if (message.event === 'phx_error' || message.event === 'phx_close') socket?.close()
    })
    socket.addEventListener('close', fallBackToPolling)
  }

  return () => {
    stopped = true
    clearInterval(heartbeat)
    clearInterval(poll)
    clearTimeout(pending)
    socket?.removeEventListener('close', fallBackToPolling)
    socket?.close()
  }
}
