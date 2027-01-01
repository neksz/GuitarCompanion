import { create } from 'zustand'

export interface IDialog {
  title: string
  message: string
  /** Without it there is nothing to decide, and only a button to close. */
  confirmLabel?: string
  destructive?: boolean
}

interface IOpenDialog extends IDialog {
  id: number
  answer: (confirmed: boolean) => void
}

/** Shown one after another by DialogHost. */
export const useDialogs = create<{ queue: IOpenDialog[] }>(() => ({ queue: [] }))

let lastId = 0

const show = (dialog: IDialog): Promise<boolean> =>
  new Promise((resolve) => {
    const id = ++lastId
    const answer = (confirmed: boolean): void => {
      useDialogs.setState((s) => ({ queue: s.queue.filter((d) => d.id !== id) }))
      resolve(confirmed)
    }
    useDialogs.setState((s) => ({ queue: [...s.queue, { ...dialog, id, answer }] }))
  })

/** Asks before something is deleted. */
export const confirmDelete = (title: string, message: string, label = 'Delete'): Promise<boolean> =>
  show({ title, message, confirmLabel: label, destructive: true })

export const showError = (title: string, err?: unknown): void => {
  const reason = err instanceof Error ? err.message : typeof err === 'string' ? err : ''
  void show({ title, message: reason || 'Check your connection and try again.' })
}
