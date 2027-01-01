import { describe, expect, it } from 'vitest'
import {
  learnNames,
  readPdfCredits,
  type IKnownNames,
  type IPdfText
} from '../src/shared/pdfArtist'

const PAGE = { width: 600, height: 840 }

/** Lines as [text, size, left?], from the top of the page down. */
type Line = [text: string, size: number, x?: number]
const page = (...lines: Line[]): IPdfText[] =>
  lines.map(([str, size, x = 200], i) => ({
    str,
    transform: [size, 0, 0, size, x, PAGE.height - 60 - i * 20],
    width: str.length * size * 0.5
  }))
const artistOn = (...lines: Line[]): string | undefined =>
  readPdfCredits(page(...lines), PAGE.height).artist

describe('the artist on a PDF', () => {
  it('is the name under the title', () => {
    expect(
      artistOn(
        ['All I Want', 25],
        ['Kodaline', 12],
        ['Arranged by Iqbal Gumilar', 10, 450],
        ["Link to Iqbal's channel: youtube.com/@i.g", 10, 390],
        ['Standard tuning', 8, 40],
        ['Intro', 10, 50]
      )
    ).toBe('Kodaline')
  })

  it.each<[string, Line[], string]>([
    ['after a dash', [['Ameno - Queen', 25]], 'Queen'],
    ['before a dash', [['Robert Miles - Children - Fingerstyle', 27]], 'Robert Miles'],
    ['in brackets', [['Dream On (Aerosmith)', 24]], 'Aerosmith'],
    ['in brackets in front', [["(Måneskin) Beggin' - Guitar Cover", 23]], 'Måneskin'],
    ['after "by"', [['All Star by Smash Mouth', 24]], 'Smash Mouth']
  ])('can be in the title: %s', (_, lines, artist) => {
    expect(artistOn(...lines, ['Standard tuning', 8])).toBe(artist)
  })

  it('can be as large as the title, and above it', () => {
    expect(artistOn(['The Carpenters', 49], ['Top Of The World', 49])).toBe('Carpenters')
  })

  it.each<[string, Line[], string | undefined]>([
    [
      'the arranger',
      [
        ['Hotel California', 24],
        ['Arr. James Bartholomew', 12]
      ],
      undefined
    ],
    [
      'a known arranger',
      [
        ['Playing God', 25],
        ['Paolo Gans', 12]
      ],
      undefined
    ],
    [
      'the arranger of',
      [
        ['Bones', 37],
        ['Queen - Arrangement by Somebody Else', 12]
      ],
      'Queen'
    ],
    [
      'who plays the cover',
      [
        ['Shut Up And Dance', 25],
        ['Fingerstyle Guitar Cover', 12],
        ['Somebody Else', 12],
        ['Music by Walk The Moon', 10]
      ],
      'Walk the Moon'
    ],
    [
      'somebody who is credited as the arranger too',
      [
        ['Numb', 27],
        ['Cover by Somebody Else', 13],
        ['Music by Somebody Else', 10]
      ],
      undefined
    ],
    [
      'the soundtrack',
      [
        ['Bella Ciao', 29],
        ['La Casa De Papel OST', 15]
      ],
      undefined
    ],
    [
      'the film',
      [
        ["He's a Pirate", 25],
        ['(from "Pirates of the Caribbean")', 12]
      ],
      undefined
    ],
    [
      'a website',
      [
        ['Get Lucky', 33],
        ['www.GoliathGuitarTutorials.com', 13]
      ],
      undefined
    ],
    [
      'playing instructions',
      [
        ['Bones', 27],
        ['XX', 13],
        ['O - Wrist bumping', 13]
      ],
      undefined
    ],
    [
      'the music',
      [
        ['Stand By Me', 25],
        ['Standard tuning', 8],
        ['Some Words', 10]
      ],
      undefined
    ]
  ])('is not %s', (_, lines, artist) => {
    expect(artistOn(...lines)).toBe(artist)
  })

  it('falls back to who wrote the music', () => {
    expect(
      artistOn(['My Life', 29], ['Written by Cecilia Krull', 15], ['Arranged by Some One', 15])
    ).toBe('Cecilia Krull')
  })

  it('keeps several artists, and writes known ones like the app does', () => {
    expect(artistOn(['Falling Down', 25], ['Lil peep & Someone New', 12])).toBe(
      'Lil Peep & Someone New'
    )
    expect(artistOn(['Californication', 25], ['Red Hot Chilli Peppers', 12])).toBe(
      'Red Hot Chili Peppers'
    )
    expect(artistOn(['Yesterday', 25], ['Beatles', 12])).toBe('The Beatles')
  })

  it('puts names together that the file has in pieces', () => {
    const [title, first] = page(['Golden', 25], ['AUD', 12])
    const at = (str: string, x: number, width: number): IPdfText => ({
      str,
      width,
      transform: [12, 0, 0, 12, x, first.transform[5]]
    })
    const items = [title, at('AUD', 200, 24), at('REY', 224, 24), at('NUNA', 252, 30)]
    expect(readPdfCredits(items, PAGE.height).artist).toBe('AUDREY NUNA')
    // Bold text that is printed twice
    expect(readPdfCredits([...items, at('NUNA', 252, 30)], PAGE.height).artist).toBe('AUDREY NUNA')
  })

  it('is unknown for scans', () => {
    expect(readPdfCredits([], PAGE.height).artist).toBeUndefined()
  })
})

describe('how clear the artist is', () => {
  const credits = (
    known: IKnownNames | undefined,
    ...lines: Line[]
  ): [string | undefined, boolean] => {
    const { artist, sure } = readPdfCredits(page(...lines), PAGE.height, known)
    return [artist, sure]
  }
  const learn = (...attributes: { artist?: string; arranger?: string }[]): IKnownNames =>
    learnNames(attributes.map((a) => ({ attributes: a })))

  it('is clear for known artists, and for names next to who made the tab', () => {
    expect(credits(undefined, ['Yellow', 25], ['Coldplay', 12])).toEqual(['Coldplay', true])
    expect(
      credits(undefined, ['All I Want', 25], ['Kodaline', 12], ['Arranged by Some One', 10])
    ).toEqual(['Kodaline', true])
  })

  it('is a guess for a lone name nobody knows', () => {
    expect(credits(undefined, ['Theme', 25], ['Ghostbusters', 12])).toEqual(['Ghostbusters', false])
  })

  it('leaves both halves of a title open', () => {
    const result = readPdfCredits(page(['Ameno - ERA', 25]), PAGE.height)
    expect(result).toMatchObject({ artist: undefined, sure: false, options: ['ERA', 'Ameno'] })
  })

  it('shows what the page says, without the music', () => {
    const lines: Line[] = [
      ['Theme', 25],
      ['Ghostbusters', 12],
      ['e|---2---3---|', 11]
    ]
    expect(readPdfCredits(page(...lines), PAGE.height).heading).toEqual(['Theme', 'Ghostbusters'])
  })

  it('learns the artists of other tabs', () => {
    expect(credits(learn({ artist: 'ERA' }), ['Ameno - ERA', 25])).toEqual(['ERA', true])
  })

  it('learns who makes tabs', () => {
    const arranged = readPdfCredits(
      page(['One', 25], ['Kodaline', 12], ['Arranged by Dano-wa', 10]),
      PAGE.height
    )
    expect(arranged.arranger).toBe('Dano-wa')
    expect(credits(learn(arranged), ['Two', 25], ['Dano-wa', 12])).toEqual([undefined, false])
  })

  it('never takes a famous artist for somebody who makes tabs', () => {
    expect(
      credits(learn({ arranger: 'Metallica' }), ['One', 25], ['As recorded by Metallica', 12])
    ).toEqual(['Metallica', true])
  })

  it('asks when somebody is saved as both', () => {
    const both = learn({ artist: 'Some One' }, { arranger: 'Some One' })
    expect(credits(both, ['Song', 25], ['Some One', 12])).toEqual(['Some One', false])
  })
})
