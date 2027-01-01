import type { IGuitarTab } from '../../../../shared/types'

export const titleOf = (tab: IGuitarTab): string => tab.attributes?.displayName || tab.name

export function moveItem<T>(list: T[], index: number, by: -1 | 1): T[] {
  const target = index + by
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}
