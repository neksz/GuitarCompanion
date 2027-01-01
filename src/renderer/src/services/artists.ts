import { getFileType } from '../../../shared/fileType'
import { learnNames, readPdfCredits, type IPdfCredits } from '../../../shared/pdfArtist'
import type { IGuitarTab, ITabAttributes } from '../../../shared/types'
import type { IPdfHeader } from '../utils/pdfArtistReader'
import { api } from './api'

/** Reads the credits with what the rest of the library says about artists and makers of tabs. */
export async function creditsOf({ items, pageTop }: IPdfHeader): Promise<IPdfCredits> {
  return readPdfCredits(items, pageTop, learnNames(await api.getFiles()))
}

/** What can be saved without asking. */
export function clearDetails({ artist, sure, arranger }: IPdfCredits): ITabAttributes {
  return { ...(sure && artist ? { artist } : {}), ...(arranger ? { arranger } : {}) }
}

/** A tab whose file does not make clear who the artist is. */
export interface IArtistQuestion extends IPdfCredits {
  tab: IGuitarTab
  /** What the first page looks like. */
  picture?: string
}

export interface IFoundArtists {
  found: number
  /** Why some tabs could not be read or saved, one for each. */
  errors: string[]
  questions: IArtistQuestion[]
}

async function save(id: string, attributes: ITabAttributes): Promise<void> {
  if (Object.keys(attributes).length === 0) return
  const res = await api.updateAttributes(id, attributes)
  if (!res.success) throw new Error(res.error || 'Could not save')
}

/** Reads the artists from the files of tabs and saves the clear ones. */
export async function findArtists(
  tabs: IGuitarTab[],
  onProgress: (done: number) => void
): Promise<IFoundArtists> {
  const result: IFoundArtists = { found: 0, errors: [], questions: [] }
  const attempt = async (action: () => Promise<void>): Promise<void> => {
    try {
      await action()
    } catch (err) {
      result.errors.push(err instanceof Error ? err.message : String(err))
    }
  }

  const unclear: { tab: IGuitarTab; header: IPdfHeader; picture?: string }[] = []
  for (const [index, tab] of tabs.entries()) {
    onProgress(index + 1)
    const kind = getFileType(tab.name)
    if (kind !== 'pdf' && kind !== 'gp') continue
    await attempt(async () => {
      const file = await api.readFile(tab.id, { keep: false })
      if (!file.success || !file.data) throw new Error(file.error || 'Could not read the file')
      if (kind === 'gp') {
        const { analyzeGpFile } = await import('../utils/guitarProAnalyzer')
        const artist = (await analyzeGpFile(new File([file.data], tab.name))).artist?.trim()
        if (!artist) return
        await save(tab.id, { artist })
        result.found++
        return
      }
      const { readPdfHeaderFrom, renderFirstPage } = await import('../utils/pdfArtistReader')
      const header = await readPdfHeaderFrom(file.data.slice())
      const credits = await creditsOf(header)
      await save(tab.id, clearDetails(credits))
      if (credits.sure) result.found++
      else if (credits.options.length > 0) {
        // Now, because the file would have to be downloaded again later
        const picture = await renderFirstPage(file.data.slice()).catch((err) => {
          console.warn('[artists] Could not show the page:', err)
          return undefined
        })
        unclear.push({ tab, header, picture })
      }
    })
  }

  // The tabs that came later can have named the artist, or who made the tab
  for (const { tab, header, picture } of unclear) {
    await attempt(async () => {
      const credits = await creditsOf(header)
      if (credits.sure) {
        await save(tab.id, clearDetails(credits))
        result.found++
      } else if (credits.options.length > 0) result.questions.push({ tab, picture, ...credits })
    })
  }
  return result
}
