import type { GroupBase } from 'react-select'

export interface ISelectOption {
  value: string
  label: string
}
export type SelectOptions = (ISelectOption | GroupBase<ISelectOption>)[]

/** Options whose text is what gets saved. */
export const toOptions = (values: readonly string[]): ISelectOption[] =>
  values.map((value) => ({ value, label: value }))

const capoLabel = (capo: number): string => (capo === 0 ? 'No capo' : `Capo ${capo}`)

/** The empty value stands for any capo. */
export const capoOptions = (capos: number[]): ISelectOption[] => [
  { value: '', label: 'Any capo' },
  ...capos.map((capo) => ({ value: String(capo), label: capoLabel(capo) }))
]
