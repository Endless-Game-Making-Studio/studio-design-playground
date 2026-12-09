import type { FraysEndAdapter, FraysEndSprite } from './fraysEnd'
import { FraysEndCodeError } from './fraysEnd'
import type { Point } from './types'

// Stand-ins until the shared town exists: the group leader's code and the
// code that clears the map. They are no secret, only a way to walk the flow.
export const DEMO_ACCESS_CODE = 'FRAYSEND'
export const DEMO_ADMIN_CODE = 'CLEARTOWN'

export const FRAYS_END_STORAGE_KEY = 'patchworkshop-frays-end'

interface StoredSprite {
  id: string
  // The house as a PNG data URL, so it survives a reload.
  image: string
  position: Point
}

type SpriteStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const sameCode = (typed: string, expected: string) => typed.trim().toUpperCase() === expected

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/**
 * Fray's End kept in this browser only. Every house here was added on this
 * device, so all of them are yours: there is nobody else's to show.
 */
export function createLocalFraysEnd(storage?: SpriteStorage): FraysEndAdapter {
  // Looked up on use: the server render creates the adapter too, and has no
  // localStorage.
  const store = () => storage ?? localStorage

  function read(): StoredSprite[] {
    try {
      const parsed = JSON.parse(store().getItem(FRAYS_END_STORAGE_KEY) ?? '[]')
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  // Throws when storage is full, so an upload that wasn't kept says so.
  function write(sprites: StoredSprite[]) {
    store().setItem(FRAYS_END_STORAGE_KEY, JSON.stringify(sprites))
  }

  const toSprite = (stored: StoredSprite): FraysEndSprite => ({
    id: stored.id,
    imageUrl: stored.image,
    position: { ...stored.position },
    mine: true
  })

  return {
    async verifyAccessCode(code) {
      return sameCode(code, DEMO_ACCESS_CODE)
    },

    async uploadSprite(image, accessCode) {
      if (!sameCode(accessCode, DEMO_ACCESS_CODE)) throw new FraysEndCodeError()
      const stored: StoredSprite = { id: crypto.randomUUID(), image: await blobToDataUrl(image), position: { x: 0, y: 0 } }
      write([...read(), stored])
      return toSprite(stored)
    },

    async listSprites() {
      return read().map(toSprite)
    },

    async moveSprite(id, position) {
      write(read().map(sprite => sprite.id === id ? { ...sprite, position: { ...position } } : sprite))
    },

    async clearSprites(adminCode) {
      if (!sameCode(adminCode, DEMO_ADMIN_CODE)) return false
      store().removeItem(FRAYS_END_STORAGE_KEY)
      return true
    }
  }
}

/** A town held in memory, for stories: nothing is written anywhere. */
export function createMemoryFraysEnd(seed: { image: string, position: Point }[] = []): FraysEndAdapter {
  const values = new Map<string, string>()
  const adapter = createLocalFraysEnd({
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  })
  values.set(FRAYS_END_STORAGE_KEY, JSON.stringify(seed.map((sprite, index) => ({ id: `seed-${index}`, ...sprite }))))
  return adapter
}
