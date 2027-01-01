import React from 'react'
import { Settings } from 'lucide-react'

/** Opens the settings on phones, which have no sidebar. Hidden everywhere else by CSS. */
export const SettingsButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    className="icon-btn phone-only settings-btn"
    onClick={onClick}
    aria-label="Settings"
  >
    <Settings size={18} />
  </button>
)
