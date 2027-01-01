import React from 'react'
import { Icons } from '../components/Icons'
import { Modal } from '../components/Modal'

interface ConfirmationModalProps {
  title: string
  message: string
  confirmLabel?: string
  /** Null for a message that needs no answer. */
  cancelLabel?: string | null
  isDestructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDestructive = false,
  onConfirm,
  onCancel
}) => {
  return (
    <Modal label={title} onClose={onCancel} role="alertdialog">
      <div className="modal-header">
        <h3 className="modal-title">
          {isDestructive && <Icons.Trash2 size={20} color="#f44336" />}
          {title}
        </h3>
      </div>
      <div className="modal-body">
        <p className="modal-message">{message}</p>
      </div>
      <div className="modal-actions">
        {cancelLabel !== null && (
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            {cancelLabel}
          </button>
        )}
        <button
          type="button"
          className={`btn ${isDestructive ? 'btn-danger' : 'btn-primary'}`}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
