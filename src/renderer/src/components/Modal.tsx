import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useIsClosing } from '../utils/usePresence'
import { useSheetDrag } from '../utils/useSheetDrag'

interface ModalProps {
  label: string
  onClose: () => void
  /** Panel width on tablet and desktop. Phones always get a full-width bottom sheet. */
  width?: number
  /** Turn off for forms, where a stray tap would throw away edits. */
  closeOnBackdrop?: boolean
  /** While there is something to lose, only the dialog's own buttons close it: no backdrop, Escape or drag. */
  locked?: boolean
  role?: 'dialog' | 'alertdialog'
  className?: string
  children: React.ReactNode
}

/** Dialog on tablet and desktop, draggable bottom sheet on phones. Render inside <Presence>. */
export const Modal: React.FC<ModalProps> = ({
  label,
  onClose,
  width = 400,
  closeOnBackdrop = true,
  locked = false,
  role = 'dialog',
  className = '',
  children
}) => {
  // Fullscreen shows nothing but the element itself and what is inside it
  const [target] = useState(() => document.fullscreenElement || document.body)
  const closing = useIsClosing()
  const panelRef = useRef<HTMLDivElement>(null)
  const dragHandlers = useSheetDrag(onClose, locked)

  // Move focus in on open, give it back on close
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.focus({ preventScroll: true })
    return () => previous?.focus?.({ preventScroll: true })
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.stopPropagation()
      if (!locked) onClose()
      return
    }
    if (e.key !== 'Tab' || !panelRef.current) return

    const focusable = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]'
      )
    ).filter((el) => el.offsetParent !== null)
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div
      className="modal-overlay"
      data-closing={closing || undefined}
      onKeyDown={handleKeyDown}
      onMouseDown={(e) => {
        if (closeOnBackdrop && !locked && e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className={`modal-panel ${className}`}
        style={{ '--modal-width': `${width}px` } as React.CSSProperties}
        role={role}
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-sheet
      >
        <div className="sheet-handle" aria-hidden="true" {...dragHandlers} />
        {children}
      </div>
    </div>,
    target
  )
}
