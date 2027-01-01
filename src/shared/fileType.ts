export type TabFileType = 'pdf' | 'gp' | 'txt' | 'other'

const PLAYER_EXTENSIONS = ['gp', 'gp3', 'gp4', 'gp5', 'gpx', 'musicxml', 'mxl']

const extensionOf = (filename: string): string => {
  const dot = filename.lastIndexOf('.')
  return dot === -1 ? '' : filename.slice(dot + 1).toLowerCase()
}

/** Which viewer a file opens in. "gp" is everything the score player reads, MusicXML included. */
export const getFileType = (filename: string): TabFileType => {
  const ext = extensionOf(filename)
  if (ext === 'pdf') return 'pdf'
  if (PLAYER_EXTENSIONS.includes(ext)) return 'gp'
  if (ext === 'txt') return 'txt'
  return 'other'
}

/** The file name without an extension the app knows, for showing as a title. */
export const stripTabExtension = (filename: string): string =>
  getFileType(filename) === 'other' ? filename : filename.slice(0, filename.lastIndexOf('.'))
