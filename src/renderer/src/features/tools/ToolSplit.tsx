import React from 'react'

/** Controls next to what they change where there is room, above it on phones and tablets. */
export const ToolSplit: React.FC<{
  controls: React.ReactNode
  className?: string
  children: React.ReactNode
}> = ({ controls, className = '', children }) => (
  <div className={`tool-split ${className}`}>
    <div className="tool-controls">{controls}</div>
    <div className="tool-stage">{children}</div>
  </div>
)
