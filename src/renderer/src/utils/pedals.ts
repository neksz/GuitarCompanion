/**
 * Bluetooth page-turn pedals act as keyboards. Depending on the pedal and its mode they send
 * PageUp/PageDown or the arrow keys.
 */
export function pedalStep(e: KeyboardEvent): { step: 1 | -1; sideways: boolean } | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  switch (e.key) {
    case 'PageDown':
    case 'ArrowDown':
      return { step: 1, sideways: false }
    case 'PageUp':
    case 'ArrowUp':
      return { step: -1, sideways: false }
    case 'ArrowRight':
      return { step: 1, sideways: true }
    case 'ArrowLeft':
      return { step: -1, sideways: true }
    default:
      return null
  }
}

/** Scrolls by most of a screen. Returns false when there is nothing left to scroll that way. */
export function scrollByScreen(element: HTMLElement | null, step: 1 | -1, share = 0.8): boolean {
  if (!element) return false
  const left =
    step > 0 ? element.scrollHeight - element.clientHeight - element.scrollTop : element.scrollTop
  if (left < 8) return false
  element.scrollBy({ top: step * element.clientHeight * share, behavior: 'smooth' })
  return true
}

/** Keys meant for a control the user is in, rather than for the viewer. */
export const isTyping = (e: KeyboardEvent): boolean =>
  e.target instanceof HTMLInputElement ||
  e.target instanceof HTMLTextAreaElement ||
  e.target instanceof HTMLSelectElement ||
  (e.target instanceof HTMLElement && !!e.target.closest('[role="dialog"], [role="alertdialog"]'))
