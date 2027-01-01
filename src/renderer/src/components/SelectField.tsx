import React, { useRef, useState } from 'react'
import Select, { createFilter, type GroupBase, type SelectInstance } from 'react-select'
import CreatableSelect from 'react-select/creatable'
import { getFieldSelectStyles } from './darkSelectStyles'
import type { ISelectOption, SelectOptions } from './selectOptions'

const isGroup = (o: ISelectOption | GroupBase<ISelectOption>): o is GroupBase<ISelectOption> =>
  'options' in o

// Only what can be seen is searched, not ids
const filterOption = createFilter<ISelectOption>({ stringify: (option) => option.label })

interface SelectFieldProps {
  value: string
  options: SelectOptions
  onChange: (value: string) => void
  /** Shown while no option has the value. */
  placeholder?: string
  /** Lets the user type something that is not in the list. */
  creatable?: boolean
  /** Whether typed text also counts when the field is left without Enter. */
  keepTyped?: boolean
  /** "plain" has no box of its own. */
  variant?: 'field' | 'plain'
  /** Gives the focus back, so that keys work elsewhere again. */
  blurOnSelect?: boolean
  disabled?: boolean
  id?: string
  className?: string
  'aria-label'?: string
}

/** A dropdown in the style of the app. Long lists can be searched by typing. */
export const SelectField: React.FC<SelectFieldProps> = ({
  value,
  options,
  onChange,
  placeholder = 'Select…',
  creatable = false,
  keepTyped = false,
  variant = 'field',
  blurOnSelect = false,
  disabled,
  id,
  className = '',
  'aria-label': ariaLabel
}) => {
  const [open, setOpen] = useState(false)
  // Menus lie on top of everything. Fullscreen shows only what is inside the fullscreen element
  const [target, setTarget] = useState<HTMLElement>(document.body)
  const ref = useRef<SelectInstance<ISelectOption, false>>(null)
  const typed = useRef('')
  const flat = options.flatMap((o) => (isGroup(o) ? [...o.options] : [o]))
  const selected =
    flat.find((o) => o.value === value) ?? (creatable && value ? { value, label: value } : null)

  const create = (text: string): void => {
    const name = text.trim()
    if (!name) return
    const known = flat.find((o) => o.label.toLowerCase() === name.toLowerCase())
    typed.current = ''
    onChange(known?.value ?? name)
  }

  const handleKeys = (e: React.KeyboardEvent): void => {
    if (open) return
    if (e.key === 'Escape') {
      // A closed list has nothing to close, so the key is for what the field is in
      e.stopPropagation()
      e.preventDefault()
      e.currentTarget.parentElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      )
    } else if (e.key === 'Enter') {
      // Would send the form
      e.preventDefault()
      e.stopPropagation()
      ref.current?.openMenu('first')
    }
  }

  const props = {
    ref,
    inputId: id,
    'aria-label': ariaLabel,
    value: selected,
    options,
    placeholder,
    filterOption,
    isDisabled: disabled,
    isSearchable: creatable || flat.length > 12,
    menuIsOpen: open,
    onMenuOpen: () => {
      setTarget((document.fullscreenElement as HTMLElement | null) ?? document.body)
      setOpen(true)
    },
    onMenuClose: () => setOpen(false),
    onInputChange: (text: string) => void (typed.current = text),
    onBlur: () => keepTyped && create(typed.current),
    onChange: (option: ISelectOption | null) => option && onChange(option.value),
    menuPortalTarget: target,
    menuPlacement: 'auto' as const,
    blurInputOnSelect: blurOnSelect || undefined,
    styles: getFieldSelectStyles<ISelectOption>(variant),
    noOptionsMessage: () => 'Nothing found'
  }

  return (
    <div className={`select-field ${className}`} onKeyDownCapture={handleKeys}>
      {creatable ? (
        <CreatableSelect<ISelectOption, false>
          {...props}
          onCreateOption={create}
          formatCreateLabel={(text) => `Use "${text}"`}
        />
      ) : (
        <Select<ISelectOption, false> {...props} />
      )}
    </div>
  )
}
