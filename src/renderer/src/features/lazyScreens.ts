import React, { ComponentType, createElement, lazy, useState } from 'react'
import { ScreenUnavailable } from '../components/ScreenUnavailable'

// The viewers and the charts bring in alphaTab, pdf.js and recharts, which is most of the app's
// code. They are separate downloads so the library can show up without waiting for them.

interface LazyScreen<Props> {
  Screen: React.FC<Props>
  preload: () => Promise<void>
}

/**
 * React.lazy always shows its fallback first and then holds it for 300 ms, even for code that has
 * already arrived. So a preloaded screen is rendered directly, and only a cold one goes through lazy.
 */
function lazyScreen<Props extends object>(
  load: () => Promise<ComponentType<Props>>
): LazyScreen<Props> {
  let ready: ComponentType<Props> | null = null
  const loadOnce = async (): Promise<ComponentType<Props>> => (ready ??= await load())

  const Cold = lazy(async () => {
    try {
      return { default: await loadOnce() }
    } catch (err) {
      console.error('[lazyScreens] Failed to load screen:', err)
      return { default: ScreenUnavailable as ComponentType<Props> }
    }
  }) as unknown as ComponentType<Props>

  const Screen: React.FC<Props> = (props) => {
    // Decided once per mount; switching later would reset the screen
    const [Component] = useState<ComponentType<Props>>(() => ready ?? Cold)
    return createElement(Component, props)
  }

  // A failed preload is tried again when the screen is opened
  return { Screen, preload: () => loadOnce().then(noop, noop) }
}

const noop = (): void => {}

const pdf = lazyScreen(async () => (await import('./PdfViewer')).PdfViewer)
const gp = lazyScreen(async () => (await import('./GpViewer')).GpViewer)
const text = lazyScreen(async () => (await import('./TextViewer')).TextViewer)
const statistics = lazyScreen(async () => (await import('./StatisticsPage')).StatisticsPage)

const tools = lazyScreen(async () => (await import('./tools/ToolsPage')).ToolsPage)

export const PdfViewer = pdf.Screen
export const GpViewer = gp.Screen
export const TextViewer = text.Screen
export const StatisticsPage = statistics.Screen
export const ToolsPage = tools.Screen

/** Fetch the other screens while the app is idle, so opening one is instant and works offline. */
export function preloadScreens(): void {
  window.setTimeout(async () => {
    for (const screen of [pdf, gp, text, statistics, tools]) await screen.preload()
  }, 1500)
}
