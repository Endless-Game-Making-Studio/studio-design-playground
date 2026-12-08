import { categoryGroups, sampleAssets } from './assets'
import type { LibraryAsset, SubcategoryItem } from './types'

/** One style of a part: its pieces, shown as one section of tiles. */
export interface LibraryStyle {
  /** The style's subcategory in the catalogue, unique within its part. */
  id: string
  label: string
  pieces: LibraryAsset[]
}

/** A top-level part of the library (Structures, Windows, …). */
export interface LibraryPart {
  name: string
  /** The piece whose art stands for the part on its card. */
  cover: LibraryAsset
  count: number
  styles: LibraryStyle[]
}

/** The pieces of one part that match a search. */
export interface LibrarySearchGroup {
  part: string
  pieces: LibraryAsset[]
}

// The order and covers of Bernardo's "Pick a part" frame, not the old tree's
// order. Covers are asset ids, which are a file contract and never change.
const PART_ORDER: { name: string, coverId: string }[] = [
  { name: 'Structures', coverId: 'p1-3' },
  { name: 'Windows', coverId: 'wrc-1' },
  { name: 'Doors', coverId: 'dwr-2' },
  { name: 'Chimneys', coverId: 'cwsb-3' },
  { name: 'Decorations', coverId: 'dcw-2' }
]

// In Decorations a style read alone ("Left", "Large") says nothing, so its
// label carries its group ("Socks · Left"). Elsewhere the style name already
// says what it is ("Wood Round Closed").
const PARTS_WITH_GROUP_LABELS = new Set(['Decorations'])

interface StyleLeaf {
  id: string
  group?: string
}

function leaves(item: string | SubcategoryItem, group?: string): StyleLeaf[] {
  if (typeof item === 'string') return [{ id: item, group }]
  return (item.children ?? []).flatMap(child => leaves(child, item.name))
}

function styleLabel(part: string, leaf: StyleLeaf) {
  if (!PARTS_WITH_GROUP_LABELS.has(part) || !leaf.group) return leaf.id
  // "Empty Crates" already names its group.
  if (leaf.id.includes(leaf.group)) return leaf.id
  return `${leaf.group} · ${leaf.id}`
}

function buildPart(name: string, coverId: string): LibraryPart {
  const group = categoryGroups.find(candidate => candidate.name === name)
  const partPieces = sampleAssets.filter(asset => asset.category === name)
  const styles = (group?.subcategories ?? [])
    .flatMap(item => leaves(item))
    .map(leaf => ({
      id: leaf.id,
      label: styleLabel(name, leaf),
      pieces: partPieces.filter(asset => asset.subcategory === leaf.id)
    }))
    .filter(style => style.pieces.length > 0)

  return {
    name,
    cover: partPieces.find(asset => asset.id === coverId) ?? partPieces[0]!,
    count: partPieces.length,
    styles
  }
}

export const libraryParts: LibraryPart[] = PART_ORDER.map(({ name, coverId }) => buildPart(name, coverId))

export function findPart(name: string | null) {
  return libraryParts.find(part => part.name === name)
}

/**
 * Pieces whose name contains the query (trimmed, case-insensitive), grouped
 * by part in the library's order. Parts with no match are left out; an empty
 * query matches nothing.
 */
export function searchLibrary(query: string): LibrarySearchGroup[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  return libraryParts
    .map(part => ({
      part: part.name,
      pieces: part.styles.flatMap(style => style.pieces).filter(asset => asset.name.toLowerCase().includes(needle))
    }))
    .filter(group => group.pieces.length > 0)
}
