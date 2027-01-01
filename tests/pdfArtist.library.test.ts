import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { learnNames, readPdfCredits, type IPdfText } from '../src/shared/pdfArtist'

// The headers of real tabs, with the artists checked by hand. They come from somebody's own library,
// so the file is not in the repository, and without it there is nothing to test here.
const FILE = new URL('./private/artists.json', import.meta.url)

interface IPage {
  name: string
  artist: string | null
  pageTop: number
  items: IPdfText[]
}

/** Spelling, accents and guests do not count. */
const plain = (name: string): string =>
  name
    .normalize('NFD')
    .toLowerCase()
    .replace(/\(?\b(?:ft|feat)\b.*/, '')
    .replace(/^the /, '')
    .replace(/[^\p{L}\p{N}]/gu, '')

describe.skipIf(!existsSync(FILE))('the artists of a real library', () => {
  const pages: IPage[] = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : []
  const isRight = (page: IPage, name?: string): boolean =>
    !!name && !!page.artist && plain(name) === plain(page.artist)
  const first = pages.map((page) => readPdfCredits(page.items, page.pageTop))
  const learned = learnNames(
    first.map(({ artist, sure, arranger }) => ({
      attributes: { artist: sure ? artist : undefined, arranger }
    }))
  )
  const second = pages.map((page) => readPdfCredits(page.items, page.pageTop, learned))

  it.each([
    ['at first', first],
    ['with what it learned', second]
  ])('are never saved wrong, and hardly ever missed: %s', (_, results) => {
    const wrong = pages.filter((page, i) => results[i].sure && !isRight(page, results[i].artist))
    const missed = pages.filter(
      (page, i) => page.artist && !results[i].options.some((name) => isRight(page, name))
    )
    const asked = results.filter(({ sure, options }) => !sure && options.length > 0)
    expect(wrong.map(({ name }) => name)).toEqual([])
    expect(missed.map(({ name }) => name)).toEqual([])
    expect(asked.length / pages.length).toBeLessThan(0.08)
  })
})
