import React, { useLayoutEffect, useRef } from 'react'

/**
 * Slides a highlight behind the selected item of a button group. Put it first inside an
 * element with the `has-thumb` class and mark the selected child with `data-active`.
 */
export const SelectionThumb: React.FC<{ value: string | number | boolean }> = ({ value }) => {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const thumb = ref.current
    const group = thumb?.parentElement
    if (!thumb || !group) return

    const place = (): void => {
      const active = group.querySelector<HTMLElement>(':scope > [data-active="true"]')
      if (!active || active.offsetWidth === 0) {
        thumb.style.opacity = '0'
        return
      }
      const wasHidden = thumb.style.opacity !== '1'
      // First placement should not fly in from the corner
      if (wasHidden) thumb.style.transition = 'none'
      thumb.style.opacity = '1'
      thumb.style.width = `${active.offsetWidth}px`
      thumb.style.height = `${active.offsetHeight}px`
      thumb.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`
      if (wasHidden) {
        void thumb.offsetWidth
        thumb.style.transition = ''
      }
    }

    place()
    const observer = new ResizeObserver(place)
    observer.observe(group)
    return () => observer.disconnect()
  }, [value])

  return <span ref={ref} className="selection-thumb" aria-hidden="true" />
}
