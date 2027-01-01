import type { GroupBase } from 'react-select'

export interface ISelectOption {
  value: string
  label: string
}
export type SelectOptions = (ISelectOption | GroupBase<ISelectOption>)[]

/** Options whose text is what gets saved. */
export const toOptions = (values: readonly string[]): ISelectOption[] =>
  values.map((value) => ({ value, label: value }))
