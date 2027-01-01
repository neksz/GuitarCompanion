import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'
import { HEADER_PART, type IPdfText } from '../../../shared/pdfArtist'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

/** The part of a PDF that can name the artist. */
export interface IPdfHeader {
  items: IPdfText[]
  pageTop: number
}

export async function readPdfHeader(pdf: pdfjsLib.PDFDocumentProxy): Promise<IPdfHeader> {
  const page = await pdf.getPage(1)
  const pageTop = page.view[3]
  const { items } = await page.getTextContent()
  return {
    items: items.flatMap((item) =>
      'str' in item && pageTop - item.transform[5] < pageTop * HEADER_PART ? [item] : []
    ),
    pageTop
  }
}

/** The same for a PDF that is not open. Takes the bytes away, so pass a copy if they are needed. */
export async function readPdfHeaderFrom(data: Uint8Array<ArrayBuffer>): Promise<IPdfHeader> {
  const task = pdfjsLib.getDocument({ data })
  try {
    return await readPdfHeader(await task.promise)
  } finally {
    task.destroy().catch(() => {}) // stops its web worker
  }
}

/** Wide enough to read, for pages of any size. */
const PICTURE_WIDTH = 1000

/** A picture of the first page, to look up what it says. Takes the bytes away as well. */
export async function renderFirstPage(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const task = pdfjsLib.getDocument({ data })
  try {
    const page = await (await task.promise).getPage(1)
    const viewport = page.getViewport({
      scale: PICTURE_WIDTH / page.getViewport({ scale: 1 }).width
    })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    await page.render({ canvas, viewport }).promise
    return canvas.toDataURL('image/jpeg', 0.85)
  } finally {
    task.destroy().catch(() => {})
  }
}
