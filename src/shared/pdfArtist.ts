import { artistWithin, keyOf, knownArtist } from './tabName'
import { ARRANGERS, ARTISTS, TAB_MAKERS } from './tabNameData'
import type { IGuitarTab } from './types'

/** A piece of text on a page, as pdf.js returns it. */
export interface IPdfText {
  str: string
  /** The last two numbers are the position, counted from the bottom left. */
  transform: number[]
  width: number
}

/** Names to go by on top of the ones the app comes with. */
export interface IKnownNames {
  /** As they are written, by what `keyOf` makes of them. */
  artists: Map<string, string>
  /** People who make tabs. */
  makers: Set<string>
}

export interface IPdfCredits {
  artist?: string
  /** Whether the artist is clear enough to save without asking. */
  sure: boolean
  /** Everybody the artist could be when it is not clear. */
  options: string[]
  /** Who the page says made the tab. */
  arranger?: string
  /** The title and what is under it, to decide by. */
  heading: string[]
}

interface ILine {
  text: string
  size: number
  /** Distance from the top of the page. */
  top: number
}

/** The title and the credits are never further down the page than this. */
export const HEADER_PART = 0.4
/** Lines this close to the largest size are as large as the title. */
const TITLE_SIZE = 0.85

/** Where the music starts: tuning, tempo, capo, chords and the names of sections. */
const MUSIC =
  /-{3}|\btun(?:e|ing)\b|\bcapo\b.{0,9}\d|^drop(?:ped)?\s?[a-g]\b|^capo\b|^(?:no capo|moderate|freely|free time|intro|verse|pre-?chorus|chorus|interlude|bridge|outro|let ring|harm|gliss|barre)\b|^[a-z]{1,2}-gt$|^[a-z]{1,4}\.?guit?\.$|^(?:[A-G][#b♯♭]?(?:maj|min|m|dim|aug|sus|add|no)?\d*(?:\/[A-G][#b]?)?(?:\s+|$))+$/i
const LINK = /https?:|www\.|\.(?:com|net|org|info)\b|@|youtu|patreon|subs?cribe/i
/** Lines about the tab, the film or the channel instead of the artist. */
const NOT_A_NAME =
  /channel|\bOST\b|soundtrack|\b(?:guitar|guitarra|guitars|steel|nylon|drums?|tabs?|tablature|notes?|fingerstyle|acoustic|chords|sheet|video|live|slap|thumb|strings?|muted?|track)\b|^(?:from|in)\b|[=*<>]|^[a-z]\.\s?[a-z](?:\.|\b)|^[xo](?:\s?[xo])*$|^[a-z]{1,3}\s?-\s?[a-z]+$|^(?:this is|please|thank|support|enjoy|like)\b|\bsongs$|^\P{L}*$/iu
const COVER = /\b(?:cover|arrangement|version|arr)\b/i
const MAKER_BY =
  /\b(?:arr\w*|tab(?:bed|s)?|transcri\w+|cover|performed|played|rewritten|guitar|version)\b[^()]*?\bby:?\s+(.+)$/i
/** The credits that only people who make tabs get. Artists perform and play their songs too. */
const SURE_MAKER = /\b(?:arr\w*|tab(?:bed|s)?|transcri\w+|cover)\b/i
const RECORDED_BY = /\brecorded by\s+(.+)$/i
const MAKER_LABEL = /^\(?(?:arr(?:\.|:|anged\b)|tabs?:)\s*(?:by\s+)?(.+)$/i
const COMPOSER =
  /^(?:(?:words|lyrics)\s*(?:&|and)\s*)?(?:music|composed|written)(?:\s+(?:&|and)\s+\w+)?\s*(?:by\b|:)\s*(.+)$/i

const builtInMakers = new Set([...ARRANGERS, ...TAB_MAKERS].map(keyOf))

/** The artists and the makers of tabs that the library already names. */
export function learnNames(tabs: Pick<IGuitarTab, 'attributes'>[]): IKnownNames {
  const artists = new Map<string, string>()
  const makers = new Set<string>()
  for (const { attributes } of tabs) {
    const artist = attributes?.artist?.trim()
    const arranger = keyOf(attributes?.arranger ?? '')
    if (artist && keyOf(artist)) artists.set(keyOf(artist), artist)
    if (arranger && !knownArtist(arranger)) makers.add(arranger)
  }
  for (const key of [...artists.keys()]) {
    if (builtInMakers.has(key)) artists.delete(key)
    // Somebody who is both has to be told apart by the page
    else if (makers.delete(key)) artists.delete(key)
  }
  return { artists, makers }
}

const NOTHING_LEARNED: IKnownNames = { artists: new Map(), makers: new Set() }

/** Puts the pieces of text back together into the lines they are on. */
function toLines(items: IPdfText[], pageTop: number): ILine[] {
  const pieces = items
    .filter((item) => item.str.trim())
    .map((item) => ({
      text: item.str.trim(),
      x: item.transform[4],
      end: item.transform[4] + item.width,
      size: Math.hypot(item.transform[2], item.transform[3]),
      top: pageTop - item.transform[5]
    }))
    .sort((a, b) => a.top - b.top || a.x - b.x)

  const rows: (typeof pieces)[] = []
  for (const piece of pieces) {
    const row = rows.at(-1)
    if (row && piece.top - row[0].top < row[0].size * 0.3) row.push(piece)
    else rows.push([piece])
  }

  const lines: (ILine & { x: number; end: number })[] = []
  for (const row of rows) {
    const first = lines.length
    for (const piece of row.sort((a, b) => a.x - b.x)) {
      const line = lines.length > first ? lines[lines.length - 1] : undefined
      // Bold text is sometimes the same text printed twice
      if (line?.text.endsWith(piece.text) && piece.x < line.end - piece.size * 0.3) continue
      const gap = line ? piece.x - line.end : Infinity
      if (line && gap < piece.size * 1.2 && Math.abs(line.size - piece.size) < 1) {
        line.text += (gap > piece.size * 0.12 ? ' ' : '') + piece.text
        line.end = piece.end
      } else lines.push({ ...piece })
    }
  }
  return lines
}

/** Whether one letter added, removed or changed turns one text into the other. */
function isOneTypoAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start++
  const restA = a.slice(start + (a.length >= b.length ? 1 : 0))
  const restB = b.slice(start + (b.length >= a.length ? 1 : 0))
  return restA === restB
}

const artistKeys = ARTISTS.map((name): [string, string] => [keyOf(name), name])

/** Also finds "Beatles", "The Eagles" and "Red Hot Chilli Peppers". */
function recognize(name: string, learned: IKnownNames): string | undefined {
  const key = keyOf(name)
  const exact =
    knownArtist(name) ??
    // "XX" is a slap on the strings, not The xx
    (name.length > 3 ? knownArtist(`The ${name}`) : undefined) ??
    knownArtist(name.replace(/^the\s+/i, '')) ??
    learned.artists.get(key)
  if (exact) return exact
  // Short names are too much alike
  if (key.length < 9) return undefined
  return [...artistKeys, ...learned.artists].find(([known]) => isOneTypoAway(key, known))?.[1]
}

const BETWEEN_ARTISTS = /(\s*(?:[&,]|\b(?:ft|feat)\b\.?)\s*)/i

/** The names in "Ed Sheeran & Elton John", with the ones the app knows written its way. */
function readNames(text: string, learned: IKnownNames): { name: string; known: boolean } {
  const whole = recognize(text, learned)
  if (whole) return { name: whole, known: true }
  const pieces = text.split(BETWEEN_ARTISTS)
  const known = pieces.map((piece, i) => (i % 2 ? undefined : recognize(piece, learned)))
  return { name: pieces.map((piece, i) => known[i] ?? piece).join(''), known: !!known[0] }
}

const clean = (text: string): string =>
  text
    .replace(/\([^)]*\)?|\[[^\]]*\]?/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:|]+|[\s\-–—:|)]+$/g, '')

/** More words than this without a comma or an "&" are a sentence. */
const MAX_WORDS = 6

const isName = (text: string): boolean =>
  // Not "B7" and other chords
  /\p{L}{2}/u.test(text) &&
  text.length <= 80 &&
  !LINK.test(text) &&
  !NOT_A_NAME.test(text) &&
  text.split(/[&,]/).every((name) => name.trim().split(' ').length <= MAX_WORDS)

interface ITitleNames {
  /** Artists the app knows. */
  known: string[]
  /** Names in a title of two parts, where either one could be the artist. */
  unknown: string[]
}

/** The names in titles like "Numb - Linkin Park" and "Dream On (Aerosmith)". */
function namesInTitle(title: string, learned: IKnownNames, makers: Set<string>): ITitleNames {
  const parts = title
    .split(/\s+[-–—|]\s+|—|\s+by\s+|[()]/i)
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 1) {
    const within = artistWithin(parts[0])
    return { known: within ? [within] : [], unknown: [] }
  }
  const names = parts.map((part) => readNames(part, learned))
  const known = names.flatMap(({ name, known }) => (known ? [name] : []))

  // "(Måneskin) Beggin'": what comes before a title in brackets is the artist
  const first = title.match(/^\(([^)]+)\)\s*\p{L}/u)?.[1]
  if (first && isName(first)) return { known, unknown: [first] }
  const halves = title
    .split(/\s+[-–—]\s+/)
    .map(clean)
    .filter(isName)
  const isOpen = halves.length === 2 && !halves.some((half) => makers.has(keyOf(half)))
  return { known, unknown: isOpen ? halves.reverse() : [] }
}

/**
 * Who the first page of a tab says the song is by. People who arranged or wrote down the tab are
 * not the artist.
 */
export function readPdfCredits(
  items: IPdfText[],
  pageTop: number,
  learned: IKnownNames = NOTHING_LEARNED
): IPdfCredits {
  const lines = toLines(items, pageTop).filter((line) => line.top < pageTop * HEADER_PART)
  const headings = lines.filter((line) => !MUSIC.test(line.text) && /\p{L}{2}/u.test(line.text))
  const largest = Math.max(...headings.map((line) => line.size))
  const title = headings.find((line) => line.size >= largest * TITLE_SIZE)
  if (!title) return { sure: false, options: [], heading: [] }

  const below = lines.slice(lines.indexOf(title) + 1)
  const musicAt = below.findIndex((line) => MUSIC.test(line.text))
  const credits = musicAt === -1 ? below : below.slice(0, musicAt)
  const read = (text: string): { name: string; known: boolean } => readNames(text, learned)

  const makers = new Set([...builtInMakers, ...learned.makers])
  const names: string[] = []
  const composers: string[] = []
  let arranger: string | undefined
  let isMakerNext = false
  for (const { text, size } of credits) {
    const wasMakerNext = isMakerNext
    isMakerNext = false
    const composer = text.match(COMPOSER)?.[1]
    const credit = text.match(MAKER_BY) ?? text.match(MAKER_LABEL)
    const maker = credit && clean(credit[1])
    if (composer) {
      // "Music by Adrian Vida & Tabbed by Adrian Vida"
      const name = clean(composer.split(/\.\s|\s+&\s+(?:arr|tab)/i)[0])
      if (isName(name) && !COVER.test(name) && !/^(?:trad|by)\b|^[a-z]+\d+$/i.test(name))
        composers.push(name)
    }
    if (maker && SURE_MAKER.test(text)) {
      makers.add(keyOf(maker))
      if (isName(maker) && !COVER.test(maker)) arranger ??= maker
    } else if (maker && read(maker).known) names.push(maker)
    else if (maker) makers.add(keyOf(maker))
    if (composer) continue

    const recorded = text.match(RECORDED_BY)?.[1]
    // "Queen - Arrangement by Martin Rauhofer" and "RHCP (by Guitarplayspb)"
    const before = clean(recorded ?? text.split(/\s+[-–—]\s+/)[0]).replace(/^by\s+/i, '')
    const isCredit = COVER.test(before) || MAKER_BY.test(before) || MAKER_LABEL.test(before)
    if (isCredit || !isName(before) || LINK.test(text)) {
      // The name under "Fingerstyle guitar cover" is who plays it
      isMakerNext = !maker && /\bcover\b/i.test(text)
    } else if (wasMakerNext) makers.add(keyOf(before))
    // An unknown name as large as the title is the rest of the title
    else if (size < title.size * TITLE_SIZE || read(before).known) {
      const parts = text.split(/\s+[-–—]\s+/).map(clean)
      names.push(parts.find((part) => read(part).known) ?? before)
    }
  }

  const answer = (artist: string | undefined, sure: boolean, options: string[]): IPdfCredits => ({
    artist,
    sure,
    options: [...new Set(options)],
    arranger,
    heading: [title, ...credits].slice(0, 5).map((line) => line.text)
  })

  // Some put the artist above the title, just as large
  const asArtist = read(clean(title.text))
  if (asArtist.known && headings.some((line) => line !== title && line.size > title.size * 0.7))
    return answer(asArtist.name, true, [asArtist.name])
  const inTitle = namesInTitle(title.text, learned, makers)
  if (inTitle.known.length > 0)
    return answer(inTitle.known[0], inTitle.known.length === 1, inTitle.known)

  const isArtist = (name: string): boolean => !makers.has(keyOf(name))
  const found = names.filter(isArtist).map(read)
  const known = found.find((name) => name.known)
  if (known) return answer(known.name, true, [known.name])

  // Once the page names who made the tab as well, the other name is the artist
  const namesMaker = !!arranger || found.length < names.length
  const isClear = found.length === 1 && namesMaker && inTitle.unknown.length === 0
  const composer = composers.find(isArtist)
  const options = [...found.map(({ name }) => name), ...inTitle.unknown]
  if (options.length > 0) {
    // With two halves of a title and nothing else there is no telling which one it is
    const guess = found[0]?.name ?? (inTitle.unknown.length === 1 ? options[0] : undefined)
    return answer(guess, isClear, options)
  }
  if (!composer) return answer(undefined, false, [])
  const wrote = read(composer)
  return answer(wrote.name, wrote.known, [wrote.name])
}
