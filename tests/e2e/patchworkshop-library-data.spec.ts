import { test, expect } from '@playwright/test'
import { sampleAssets } from '../../app/composables/patchWorkShop/assets'
import { findPart, libraryParts, searchLibrary } from '../../app/composables/patchWorkShop/library'

// Runs in Node, no browser: checks the library's data module on its own, so a
// wrong count or label shows up here before it shows up as a UI failure.

test('parts come in the design order with counts taken from the catalogue', () => {
  expect(libraryParts.map(part => [part.name, part.count])).toEqual([
    ['Structures', 42],
    ['Windows', 70],
    ['Doors', 28],
    ['Chimneys', 56],
    ['Decorations', 93]
  ])
  for (const part of libraryParts) {
    expect(part.count).toBe(sampleAssets.filter(asset => asset.category === part.name).length)
    expect(part.styles.reduce((sum, style) => sum + style.pieces.length, 0)).toBe(part.count)
  }
})

test('every cover is the intended existing asset', () => {
  const ids = new Set(sampleAssets.map(asset => asset.id))
  expect(libraryParts.map(part => [part.cover.id, part.cover.name])).toEqual([
    ['p1-3', 'Blue House'],
    ['wrc-1', 'Yellow Window'],
    ['dwr-2', 'Blue Door'],
    ['cwsb-3', 'Red Chimney'],
    ['dcw-2', 'Yellow Wool Crate']
  ])
  for (const part of libraryParts) expect(ids.has(part.cover.id)).toBe(true)
})

test('Windows holds 70 pieces in ten styles, first Wood Round Closed', () => {
  const windows = findPart('Windows')!
  expect(windows.count).toBe(70)
  expect(windows.styles).toHaveLength(10)
  expect(windows.styles[0]!.label).toBe('Wood Round Closed')
  for (const style of windows.styles) expect(style.label).toBe(style.id)
})

test('Decorations labels its 18 styles with their group, in order', () => {
  expect(findPart('Decorations')!.styles.map(style => style.label)).toEqual([
    'Window Boxes · Flowers Long',
    'Window Boxes · Flowers Short',
    'Window Boxes · Heather',
    'Window Boxes · Empty Box',
    'Empty Crates',
    'Crates · Wool',
    'Crates · Patches',
    'Crates · Food',
    'Clothes · Shirts',
    'Clothes · Skirts',
    'Socks · Left',
    'Socks · Right',
    'Clothes · Cloaks',
    'Clothes · Cloth',
    'Clothes Line',
    'Bird Boxes',
    'Ivy · Large',
    'Ivy · Small'
  ])
})

test('search trims, ignores case and groups by part in part order', () => {
  const groups = searchLibrary('  RED ')
  expect(groups.map(group => [group.part, group.pieces.length])).toEqual([
    ['Structures', 6],
    ['Windows', 10],
    ['Doors', 4],
    ['Chimneys', 8],
    ['Decorations', 13]
  ])
  for (const group of groups) {
    for (const piece of group.pieces) {
      expect(piece.category).toBe(group.part)
      expect(piece.name.toLowerCase()).toContain('red')
    }
  }
  expect(searchLibrary('red')).toEqual(groups)
})

test('search leaves out parts without a match and finds nothing for nonsense or blank input', () => {
  expect(searchLibrary('chimney').map(group => group.part)).toEqual(['Chimneys'])
  expect(searchLibrary('unicorn')).toEqual([])
  expect(searchLibrary('')).toEqual([])
  expect(searchLibrary('   ')).toEqual([])
})
