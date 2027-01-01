export interface ITabAttributes {
  tuning?: string
  isFavorite?: boolean
  isLearned?: boolean
  isLearning?: boolean
  capo?: number
  tempo?: number
  artist?: string
  /** Who made the tab, when its file says so. Helps to tell them from artists. */
  arranger?: string
  title?: string
  timesPlayed?: number
  secondsPlayed?: number
  displayName?: string
  tags?: string[]
  tagColors?: Record<string, string>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any
}

export interface IGuitarTab {
  id: string // mega file handle or path
  name: string
  size: number
  type: 'pdf' | 'gp5' | 'txt' | 'other'
  attributes: ITabAttributes
  downloadUrl?: string // Signed URL or local path
  parentId?: string
}

export interface ILoginCredentials {
  email: string
  password: string
  keepLoggedIn: boolean
  mfaCode?: string
}

export interface IStorageStatus {
  total: number
  used: number
}

export type SortMode = 'alpha' | 'created' | 'recent' | 'played' | 'time' | 'artist'

export interface ISettings {
  defaultSortMode: SortMode
  defaultSortDirection?: 'asc' | 'desc'
  defaultTuning?: string
  defaultStatusFilter?: string[]
  defaultCapo?: number
  defaultFileType?: 'all' | 'pdf' | 'gp' | 'txt'
  pdfAlwaysFullscreen?: boolean
}

export interface IPlaySession {
  id?: string
  ts: string // ISO 8601 string
  fid: string // MEGA file id
  fn: string // File name / display name
  dur: number // Duration in seconds
  /** Set when the entry was removed. Kept so that other devices remove it as well. */
  del?: boolean
}

/** One stored copy of an app document. */
export interface IStoredDoc {
  id: string
  data: unknown
}

/** "offline": there is a saved session, but MEGA can't be reached right now. */
export type AuthStatus = 'ok' | 'offline' | 'signed-out'

export interface IGlobalApi {
  checkAuth: () => Promise<AuthStatus>
  login: (creds: ILoginCredentials) => Promise<{ success: boolean; error?: string }>
  logout: () => Promise<void>
  getFiles: () => Promise<IGuitarTab[]>
  uploadFile: (
    file: File,
    filePath: string,
    fileName: string,
    attributes: ITabAttributes
  ) => Promise<{ success: boolean; id?: string; error?: string }>
  /** Uploads content that is not a file on disk. */
  uploadData: (
    name: string,
    data: Uint8Array<ArrayBuffer>,
    attributes: ITabAttributes
  ) => Promise<{ success: boolean; id?: string; error?: string }>
  deleteFile: (id: string) => Promise<{ success: boolean; error?: string }>
  renameFile: (id: string, newName: string) => Promise<{ success: boolean; error?: string }>
  /** Changes only the given attributes. */
  updateAttributes: (
    id: string,
    attributes: ITabAttributes
  ) => Promise<{ success: boolean; error?: string }>
  getFilePath: (file: File) => string
  /** The file's content, for the app's own viewers. */
  readFile: (
    id: string,
    /** Whether the web app keeps a copy on this device, which it does unless told otherwise. */
    options?: { keep?: boolean }
  ) => Promise<{ success: boolean; data?: Uint8Array<ArrayBuffer>; error?: string }>
  /** Hands a file the app has no viewer for to the system. */
  openExternally: (id: string, name: string) => Promise<{ success: boolean; error?: string }>
  downloadFile: (
    id: string,
    name: string
  ) => Promise<{ success: boolean; canceled?: boolean; error?: string }>
  analyzePdf?: (filePath: string) => Promise<{
    success: boolean
    error?: string
    data?: { tuning: string; capo: number; previewBase64: string | null }
  }>
  getSettings: () => Promise<ISettings>
  saveSettings: (settings: ISettings) => Promise<{ success: boolean; error?: string }>
  savePdfFromHtml?: (
    html: string,
    defaultName: string
  ) => Promise<{ success: boolean; canceled?: boolean; error?: string; filePath?: string }>
  /** All stored copies of an app document. Fails, rather than returning nothing, when unreadable. */
  readDoc: (name: string) => Promise<{ success: boolean; docs?: IStoredDoc[]; error?: string }>
  /** Stores a new copy first, then removes the copies in `replaces`. */
  writeDoc: (
    name: string,
    data: unknown,
    replaces: string[]
  ) => Promise<{ success: boolean; id?: string; error?: string }>
}
