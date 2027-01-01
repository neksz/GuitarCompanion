import { ComponentType, lazy, LazyExoticComponent } from 'react'
import { ScreenUnavailable } from '../components/ScreenUnavailable'

// The viewers and the charts bring in alphaTab, pdf.js and recharts, which is most of the app's
// code. They are separate downloads so the library can show up without waiting for them.
const loadPdfViewer = (): Promise<typeof import('./PdfViewer')> => import('./PdfViewer')
const loadGpViewer = (): Promise<typeof import('./GpViewer')> => import('./GpViewer')
const loadStatistics = (): Promise<typeof import('./StatisticsPage')> => import('./StatisticsPage')

function lazyScreen<Props>(
  load: () => Promise<ComponentType<Props>>
): LazyExoticComponent<ComponentType<Props>> {
  return lazy(async () => {
    try {
      return { default: await load() }
    } catch (err) {
      console.error('[lazyScreens] Failed to load screen:', err)
      return { default: ScreenUnavailable as ComponentType<Props> }
    }
  })
}

export const PdfViewer = lazyScreen(async () => (await loadPdfViewer()).PdfViewer)
export const GpViewer = lazyScreen(async () => (await loadGpViewer()).GpViewer)
export const StatisticsPage = lazyScreen(async () => (await loadStatistics()).StatisticsPage)

/** Fetch the other screens while the app is idle, so opening one is instant and works offline. */
export function preloadScreens(): void {
  const run = async (): Promise<void> => {
    for (const load of [loadPdfViewer, loadGpViewer, loadStatistics]) {
      await load().catch(() => {}) // it is tried again when the screen is opened
    }
  }
  window.setTimeout(run, 1500)
}
