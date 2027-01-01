import { useRef } from 'react'

interface SheetDragHandlers {
  onTouchStart: (e: React.TouchEvent) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: () => void
  onTouchCancel: () => void
}

const DISMISS_DISTANCE = 90
const DISMISS_VELOCITY = 0.5 // px per ms

/**
 * Drag-down-to-dismiss for bottom sheets. Spread the handlers on the handle or header;
 * the nearest [data-sheet] ancestor follows the finger. Does nothing when that element
 * is laid out as a centred dialog instead of a sheet. With `locked`, the sheet springs back.
 */
export function useSheetDrag(onDismiss: () => void, locked = false): SheetDragHandlers {
  const drag = useRef<{ sheet: HTMLElement; startY: number; startTime: number; y: number } | null>(
    null
  )

  const settle = (dismissAllowed: boolean): void => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const velocity = d.y / Math.max(1, performance.now() - d.startTime)
    if (dismissAllowed && (d.y > DISMISS_DISTANCE || (d.y > 24 && velocity > DISMISS_VELOCITY))) {
      // Leave the offset in place: the exit animation continues from here.
      onDismiss()
      return
    }
    d.sheet.style.transition = 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)'
    d.sheet.style.transform = ''
  }

  return {
    onTouchStart: (e) => {
      const sheet = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-sheet]')
      if (!sheet || e.touches.length !== 1) return
      const docked = Math.abs(sheet.getBoundingClientRect().bottom - window.innerHeight) < 2
      if (!docked) return
      drag.current = { sheet, startY: e.touches[0].clientY, startTime: performance.now(), y: 0 }
    },
    onTouchMove: (e) => {
      const d = drag.current
      if (!d) return
      d.y = Math.max(0, e.touches[0].clientY - d.startY)
      d.sheet.style.transition = 'none'
      d.sheet.style.animation = 'none'
      d.sheet.style.transform = `translateY(${d.y}px)`
    },
    onTouchEnd: () => settle(!locked),
    onTouchCancel: () => settle(false)
  }
}
