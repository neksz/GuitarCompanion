import { useLayoutEffect, useRef } from 'react'

const MAX_ANIMATED_ROWS = 40

/**
 * When the order or contents of a list change, slides the visible rows from where they were
 * to where they are now, and fades in rows that were not there before. Rows are matched by
 * `data-flip-id`. Only rows near the viewport are animated, so big libraries stay cheap.
 */
export function useListFlip(ids: string[]): React.RefObject<HTMLTableSectionElement | null> {
  const listRef = useRef<HTMLTableSectionElement>(null)
  const positions = useRef<Map<string, number> | null>(null)
  const key = ids.join('|')

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) {
      positions.current = null
      return
    }
    const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-flip-id]'))
    const previous = positions.current
    const next = new Map(rows.map((row) => [row.dataset.flipId as string, row.offsetTop]))
    positions.current = next

    if (!previous || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const listTop = list.getBoundingClientRect().top - (rows[0]?.offsetTop ?? 0)
    const visible = rows
      .filter((row) => {
        const top = listTop + (next.get(row.dataset.flipId as string) ?? 0)
        return top > -100 && top < window.innerHeight
      })
      .slice(0, MAX_ANIMATED_ROWS)

    for (const row of visible) {
      const id = row.dataset.flipId as string
      const before = previous.get(id)
      const after = next.get(id) as number
      if (before === after) continue
      const delta = before === undefined ? 0 : before - after
      const nearby = before !== undefined && Math.abs(delta) < window.innerHeight
      row.animate(
        nearby
          ? [{ transform: `translateY(${delta}px)` }, { transform: 'none' }]
          : [{ opacity: 0 }, { opacity: 1 }],
        { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      )
    }
  }, [key])

  return listRef
}
