import { getFileType } from './fileType'
import { ALIASES, ARRANGERS, ARTISTS, CONTRACTIONS, ORDINARY_WORDS, WORDS } from './tabNameData'
import type { IGuitarTab } from './types'

/** Between the words of a file name. */
const GAP = '[\\s_-]'
const SMALL_WORDS = new Set(
  'a an and at but by dari de del di for in nor of on or the to'.split(' ')
)

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** What is left of a name when only its letters and numbers count. */
export const keyOf = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Longest first, so that a name is not cut short by one that it contains. */
const spellings = (names: string[]): [spelling: string, name: string][] =>
  names
    .flatMap((name): [string, string][] => [
      [name, name],
      ...Object.entries(ALIASES).filter(([, known]) => known === name)
    ])
    .sort(([a], [b]) => b.length - a.length)

const looseName = (spelling: string): string =>
  (spelling.match(/[\p{L}\p{N}]+/gu) ?? []).map(escape).join(`[\\s_\\-/'&.]*`)

const artistByKey = new Map(spellings(ARTISTS).map(([spelling, name]) => [keyOf(spelling), name]))
const ordinary = new Set(ORDINARY_WORDS.map(keyOf))

const CREDIT = '(?:arranged|arrangement|arr|cover|tabs?|performed|played|transcribed|guitar)'
const arrangerPatterns = spellings(ARRANGERS).map(([spelling, name]): [RegExp, string] => {
  const loose = `(?:(?:${CREDIT}\\.?${GAP}+)*by${GAP}+|arr\\.?${GAP}+)?${looseName(spelling)}(?:${GAP}+(?:arrangement|cover|version))?`
  // One word can be part of a title, so it has to be the last
  const end = /\s/.test(spelling) ? '(?![\\p{L}])' : `(?=\\)?${GAP}*$)`
  return [new RegExp(`(?<![\\p{L}])${loose}${end}`, 'giu'), name]
})
const artistPatterns = spellings(ARTISTS)
  .filter(([spelling]) => !ordinary.has(keyOf(spelling)))
  .map(([spelling]): [start: RegExp, end: RegExp] => [
    new RegExp(`^(${looseName(spelling)})!?\\s+(.+)$`, 'iu'),
    new RegExp(`^(.+?)\\s+(?:by\\s+)?(${looseName(spelling)})$`, 'iu')
  ])

/** "Maroon 5" is not the fifth copy of "Maroon". */
const endsWithNumberedArtist = new RegExp(
  `(?:${ARTISTS.filter((name) => /\d$/.test(name))
    .map(looseName)
    .join('|')})$`,
  'iu'
)

/** The fewest known words that make up a text, or null when something is left over. */
function splitWords(text: string): string[] | null {
  const lower = text.toLowerCase()
  const best: (string[] | null)[] = [[]]
  for (let end = 1; end <= text.length; end++) {
    best[end] = null
    for (let start = 0; start < end; start++) {
      const before = best[start]
      const word = lower.slice(start, end)
      if (!before || !(WORDS.has(word) || word in CONTRACTIONS)) continue
      if (!best[end] || before.length + 1 < best[end]!.length) {
        best[end] = [...before, text.slice(start, end)]
      }
    }
  }
  return best[text.length]
}

/** "jarofHearts" and "jarofhearts" to "jar of hearts". */
function unglue(word: string): string {
  if (artistByKey.has(keyOf(word))) return word
  const humps = word
    .replace(/(?<=[\p{Ll}'])(?<!Mc)(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/gu, ' ')
    .split(' ')
  // Without capitals there is less to go by, and short words are usually just words
  const shortest = humps.length > 1 ? 4 : 8
  return humps
    .map((hump) =>
      hump.length < shortest || hump === hump.toUpperCase()
        ? hump
        : (splitWords(hump)?.join(' ') ?? hump)
    )
    .join(' ')
}

/** Removes what says how or where the tab was made instead of what it is. */
function dropNoise(part: string): string {
  let text = part
    .replace(
      /\b(?:(?:easy|acoustic|solo)\s+)*fingerstyle(?:\s+(?:acoustic|guitar|covers?|tabs?|chords|version))*(?![\p{L}])/giu,
      ' '
    )
    .replace(/\bgoliath guitar tabs?\b/gi, ' ')
    .replace(/\btabs?\s*[+&]?\s*notes$|\bnotes\s*[+&]?\s*tabs?$/i, 'tab')
    .replace(/(?:^|\s)full song(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const tail = /(?:^|\s)(?:tabs?|covers?|chords|pdf|noty|taby|sample)$/i
  const isCover = tail.test(text)
  while (tail.test(text)) text = text.replace(tail, '').trim()
  if (isCover) text = text.replace(/(?:^|\s)(?:acoustic\s+)?guitar$/i, '')
  return text.replace(/(?:^|\s)drop\s?[a-g]$/i, '').trim()
}

/** The artist's name as the app writes it, when it knows the artist. */
export const knownArtist = (part: string): string | undefined => artistByKey.get(keyOf(part))

/** Also true for "Eminem ft. Dido" and "Ed Sheeran & Elton John". */
const isArtist = (part: string): boolean =>
  !!knownArtist(part) || !!knownArtist(part.split(/\s+(?:ft|feat)\b|\s*[&,]\s*/i)[0])

/** Writes every known artist in "Eminem ft. Dido" the way the app does. */
const splitArtists = (part: string): string =>
  part
    .split(/(\s+(?:ft|feat)\b\.?\s*|\s*[&,]\s*)/i)
    .map((piece, i) =>
      i % 2 ? (/f/i.test(piece) ? ' ft. ' : piece) : (knownArtist(piece) ?? titleCase(piece))
    )
    .join('')

/** The artist that a text without separators starts or ends with: "Linkin Park In The End". */
export function artistWithin(text: string): string | undefined {
  for (const [start, end] of artistPatterns) {
    const match = text.match(start)?.[1] ?? text.match(end)?.[2]
    if (match) return knownArtist(match)
  }
  return undefined
}

function titleCase(text: string): string {
  // A text that shouts is written normally, but "GTA VI" stays
  const shouts = text === text.toUpperCase() && /\p{Lu}{5}/u.test(text)
  const words = (shouts ? text.toLowerCase() : text).split(' ')
  return words
    .map((word, i) => {
      const opens = i === 0 || word.startsWith('(') || /[:(-]$/.test(words[i - 1])
      const closes = i === words.length - 1 || /\)$/.test(word) || words[i + 1]?.startsWith('(')
      const lower = word.toLowerCase()
      if (!opens && !closes && SMALL_WORDS.has(lower)) return lower
      return word.replace(/(^|[(-])(\p{Ll})/gu, (_, before, c) => before + c.toUpperCase())
    })
    .join(' ')
}

const addApostrophes = (text: string): string =>
  text.includes("'")
    ? text
    : text.replace(/\p{L}+/gu, (word) => {
        const fixed = CONTRACTIONS[word.toLowerCase()]
        if (!fixed) return word
        return word[0] === word[0].toUpperCase() ? fixed[0].toUpperCase() + fixed.slice(1) : fixed
      })

const formatted = new Map<string, string>()

/** A readable name for a file: "demons_-_imagine_dragons.pdf" to "Imagine Dragons - Demons". */
export function formatTabName(fileName: string): string {
  let name = formatted.get(fileName)
  if (name === undefined) formatted.set(fileName, (name = format(fileName)))
  return name
}

function format(fileName: string): string {
  const base = fileName.normalize('NFC').replace(/\.[a-z][a-z0-9]{1,7}$/i, '')
  let text = base
    .replace(/[’‘]/g, "'")
    .replace(/\s*[–—]\s*/g, ' - ')
    .replace(/(?<=\p{L}{3})pdf$/iu, '')
    // What is left of apostrophes: "He_39_s" and "can_t"
    .replace(/_39_(?=(?:s|t|d|m|re|ll|ve)(?:_|$))/gi, "'")
    .replace(/_39_/g, "'_")
    .replace(/(?<=(?:^|[_-])(?:can|don|won|ain|isn|didn|doesn))_t(?=_|$)/gi, "'t")
    // Websites, ids and dates
    .replace(/\((?:[\w-]+\.)+[a-z]{2,}\)/gi, '')
    .replace(/[\s_-]*www\.\S+/gi, '')
    .replace(/^\d{6,}[\s_-]+/, '')
    .replace(/[\s_-]\d{1,2}-\d{1,2}-\d{4}$/, '')
    .replace(/\s+-\s+Track \d+\b.*Songsterr.*$/i, '')
    // Tuning and capo have a place of their own
    .replace(/^\([^)]*(?:capo|drop)[^)]*\)\s*/i, '')
    .replace(/[\s_]-[\s_]+standard(?:[\s_]tuning)?$/i, '')
    // "kids__live_" was "kids (live)"
    .replace(/__(\p{L}[^()]*?)_$/u, ' ($1)')
    .trim()
  // Copies: "(1)", "_1" and "-2", but not "part_1"
  const copy =
    /(?<!(?:^|[\s_-])(?:part|pt|vol|no|op)\.?[\s_-]*)(?:[\s_-]*\(\d\)|_+\d_?|(?<=\p{L})-\d)$/iu
  if (!endsWithNumberedArtist.test(text)) text = text.replace(copy, '')
  text = text
    .replace(/[_-]c$/, '')
    .replace(/(?<=\p{Lu}\p{Ll}*)_free$/u, '')
    .replace(/^tab[_-]+/i, '')
    .replace(/finger[\s_-]?style/gi, 'fingerstyle')

  const spaced = /\s/.test(text.replace(/\s*\([^)]*\)|\s-\s/g, ''))
  if (!spaced) {
    text = text
      .replace(/[\p{L}']{4,}/gu, unglue)
      .replace(/(?<=^\d+)(?=\p{L}{3})|(?<=\p{L}{3})(?=\d$)/gu, ' ')
  }
  text = text.replace(/,(?=\p{L})/gu, ', ').replace(/(?<=[\p{L}\p{N}])\(/gu, ' (')

  const arrangers: string[] = []
  const trimGaps = (value: string): string =>
    value.replace(/\(\s*\)/g, '').replace(/^[\s_-]+|[\s_-]+$/g, '')
  const credit = (name: string): string => {
    if (!arrangers.includes(name)) arrangers.push(name)
    return ' '
  }
  for (const [pattern, name] of arrangerPatterns) {
    text = trimGaps(text.replace(pattern, () => credit(name)))
  }

  const asWords = text.replace(/[\s_-]+/g, ' ')
  const pieces = text.split('-')
  if (spaced) {
    // Hyphens belong to the words: "It's Not Good-Bye"
  } else if (/[\s_]-[\s_]/.test(text)) {
    text = text.replace(/(?<![\s_])-(?![\s_])/g, ' ')
  } else if (artistPatterns.some((patterns) => patterns.some((p) => p.test(asWords)))) {
    text = asWords
  } else if (pieces.length === 2 && (text.includes('_') || pieces.some(isArtist))) {
    // One hyphen among underscores separates the artist
    text = pieces.join(' - ')
  } else if (/^[^_-]* [^_-]*_[^_-]+$/.test(text)) {
    // So does an underscore after a name written as one word
    text = text.replace('_', ' - ')
  } else {
    text = text.replace(/(?<!^anti)-/gi, ' ')
  }
  text = text.replace(/_/g, ' ').replace(/\s+/g, ' ')

  // People the app doesn't know, where the name says what they did
  let artist = ''
  const creditUnknown = (_: string, name: string): string => {
    const clean = name.trim()
    if (isArtist(clean)) artist = splitArtists(clean)
    else credit(titleCase(clean))
    return ' '
  }
  text = text
    .replace(new RegExp(`(?:\\b${CREDIT})\\.? by ([^()]+?)(?=\\)| - |$)`, 'i'), creditUnknown)
    .replace(/\barr\.? ([^()]+?)(?=\)| - |$)/i, creditUnknown)
    .replace(
      /\(((?!(?:fingerstyle|acoustic|guitar|full)\b)[^()]+?) (?:arrangement|cover)\)/i,
      creditUnknown
    )
    .replace(/ - ([^()-]+?) arrangement$/i, creditUnknown)

  const parts = text
    .replace(/\(([^()]*)\)/g, (_, inner) => (dropNoise(inner) ? `(${dropNoise(inner)})` : ' '))
    .split(/\s+-(?=\s|$)|(?:^|\s)-\s+/)
    .map((part) => dropNoise(part.trim()))
    .filter(Boolean)

  if (!artist && parts.length > 1) {
    const index = parts.findIndex(isArtist)
    if (index !== -1) artist = splitArtists(parts.splice(index, 1)[0])
  } else if (!artist && parts.length === 1 && !isArtist(parts[0])) {
    for (const [start, end] of artistPatterns) {
      const first = parts[0].match(start)
      const last = first ? null : parts[0].match(end)
      if (!first && !last) continue
      artist = knownArtist(first ? first[1] : last![2]) ?? ''
      // "Tears-in-Heaven-I-Eric-Clapton": the "I" was a line between the two
      parts[0] = dropNoise(first ? first[2] : last![1].replace(/ I$/, ''))
      break
    }
  }

  const title = parts
    .map((part) =>
      isArtist(part)
        ? splitArtists(part)
        : titleCase(addApostrophes(part)).replace(/\b(?:\p{Lu} ){2,}\p{Lu}\b/gu, (letters) =>
            letters.replace(/ |$/g, '.')
          )
    )
    .join(' - ')
  if (!title) return arrangers.join(', ') || artist || base || fileName
  return `${artist ? `${artist} - ` : ''}${title}${arrangers.length ? ` (${arrangers.join(', ')})` : ''}`
}

/** What a tab is called everywhere in the app. */
export const titleOf = (tab: Pick<IGuitarTab, 'name' | 'attributes'>): string =>
  tab.attributes?.displayName || formatTabName(tab.name)

/**
 * Display names for the tabs that have none, by id. Names somebody chose are left alone. Tabs of
 * the same type that would look the same get a number.
 */
export function missingDisplayNames(tabs: IGuitarTab[]): Map<string, string> {
  const keyFor = (tab: IGuitarTab, name: string): string =>
    `${getFileType(tab.name)}:${name.toLowerCase()}`
  const taken = new Set(
    tabs.flatMap((t) => (t.attributes?.displayName ? [keyFor(t, t.attributes.displayName)] : []))
  )
  const names = new Map<string, string>()
  for (const tab of tabs) {
    if (tab.attributes?.displayName) continue
    const base = formatTabName(tab.name)
    let name = base
    for (let n = 2; taken.has(keyFor(tab, name)); n++) name = `${base} (${n})`
    taken.add(keyFor(tab, name))
    names.set(tab.id, name)
  }
  return names
}
