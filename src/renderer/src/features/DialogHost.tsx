import React from 'react'
import { Presence } from '../components/Presence'
import { useDialogs } from '../services/dialogs'
import { ConfirmationModal } from './ConfirmationModal'

/** Questions and errors from anywhere in the app. */
export const DialogHost: React.FC = () => {
  const dialog = useDialogs((s) => s.queue[0])
  return (
    <Presence>
      {dialog && (
        <ConfirmationModal
          key={dialog.id}
          title={dialog.title}
          message={dialog.message}
          confirmLabel={dialog.confirmLabel ?? 'OK'}
          cancelLabel={dialog.confirmLabel ? 'Cancel' : null}
          isDestructive={dialog.destructive}
          onConfirm={() => dialog.answer(true)}
          onCancel={() => dialog.answer(false)}
        />
      )}
    </Presence>
  )
}
