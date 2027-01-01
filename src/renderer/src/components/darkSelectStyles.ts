import { StylesConfig, GroupBase } from 'react-select'

export interface DarkSelectStyleOptions {
  compact?: boolean
  minWidth?: number | string
  maxWidth?: number | string
  accentColor?: string
}

export function getDarkSelectStyles<
  Option,
  IsMulti extends boolean = false,
  Group extends GroupBase<Option> = GroupBase<Option>
>(options?: DarkSelectStyleOptions): StylesConfig<Option, IsMulti, Group> {
  const compact = options?.compact ?? false
  const accent = options?.accentColor ?? '#bb86fc'

  return {
    control: (base, state) => ({
      ...base,
      backgroundColor: '#22222c',
      borderColor: state.isFocused ? accent : 'rgba(255, 255, 255, 0.12)',
      boxShadow: state.isFocused ? `0 0 0 1px ${accent}` : 'none',
      borderRadius: compact ? 8 : 6,
      minHeight: compact ? 34 : 40,
      fontSize: compact ? 12 : 14,
      cursor: 'pointer',
      minWidth: options?.minWidth,
      maxWidth: options?.maxWidth,
      transition: 'all 0.15s ease',
      '&:hover': {
        borderColor: state.isFocused ? accent : 'rgba(255, 255, 255, 0.25)'
      }
    }),
    valueContainer: (base) => ({
      ...base,
      padding: compact ? '2px 8px' : '4px 10px',
      gap: 4
    }),
    input: (base) => ({
      ...base,
      color: '#fff',
      margin: 0,
      padding: 0
    }),
    placeholder: (base) => ({
      ...base,
      color: '#777',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }),
    singleValue: (base) => ({
      ...base,
      color: '#fff',
      fontWeight: 500
    }),
    multiValue: (base) => ({
      ...base,
      backgroundColor: 'rgba(187, 134, 252, 0.15)',
      borderRadius: 4,
      border: '1px solid rgba(187, 134, 252, 0.3)'
    }),
    multiValueLabel: (base) => ({
      ...base,
      color: '#bb86fc',
      fontSize: 11,
      fontWeight: 500,
      padding: '1px 5px'
    }),
    multiValueRemove: (base) => ({
      ...base,
      color: '#bb86fc',
      cursor: 'pointer',
      padding: '0 3px',
      '&:hover': {
        backgroundColor: 'rgba(187, 134, 252, 0.3)',
        color: '#fff'
      }
    }),
    menu: (base) => ({
      ...base,
      backgroundColor: '#22222c',
      border: '1px solid #3b3b48',
      borderRadius: 8,
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6), 0 2px 6px rgba(0, 0, 0, 0.4)',
      overflow: 'hidden',
      zIndex: 9999,
      marginTop: 4
    }),
    menuPortal: (base) => ({
      ...base,
      zIndex: 99999
    }),
    menuList: (base) => ({
      ...base,
      padding: 4,
      maxHeight: 240,
      scrollbarWidth: 'thin',
      scrollbarColor: '#444 transparent'
    }),
    option: (base, state) => ({
      ...base,
      backgroundColor: state.isSelected
        ? 'rgba(187, 134, 252, 0.2)'
        : state.isFocused
          ? 'rgba(255, 255, 255, 0.08)'
          : 'transparent',
      color: state.isSelected ? accent : '#ddd',
      fontSize: compact ? 12 : 13,
      padding: compact ? '6px 10px' : '8px 12px',
      borderRadius: 5,
      cursor: 'pointer',
      transition: 'background-color 0.12s ease',
      display: 'flex',
      alignItems: 'center',
      '&:active': {
        backgroundColor: 'rgba(187, 134, 252, 0.3)'
      }
    }),
    dropdownIndicator: (base) => ({
      ...base,
      padding: compact ? 4 : 8,
      color: '#777',
      '&:hover': {
        color: '#bbb'
      }
    }),
    clearIndicator: (base) => ({
      ...base,
      padding: compact ? 4 : 8,
      color: '#777',
      cursor: 'pointer',
      '&:hover': {
        color: '#ff6b6b'
      }
    }),
    indicatorSeparator: () => ({
      display: 'none'
    }),
    noOptionsMessage: (base) => ({
      ...base,
      color: '#777',
      fontSize: 12
    })
  }
}

/** Looks like the other fields of a form, or has no box at all. */
export function getFieldSelectStyles<Option>(
  variant: 'field' | 'plain'
): StylesConfig<Option, false> {
  const dark = getDarkSelectStyles<Option>()
  const plain = variant === 'plain'
  return {
    ...dark,
    control: (base, state) => ({
      ...base,
      ...dark.control?.(base, state),
      minHeight: plain ? 28 : 40,
      borderRadius: 8,
      borderColor: plain ? 'transparent' : state.isFocused ? 'var(--accent)' : '#444',
      backgroundColor: plain ? 'transparent' : 'var(--surface-raised)',
      boxShadow: plain && state.isFocused ? '0 0 0 1px var(--accent)' : 'none',
      opacity: state.isDisabled ? 0.55 : 1,
      '@media (max-width: 640px)': { fontSize: 16 }
    }),
    valueContainer: (base) => ({ ...base, padding: plain ? '0 4px' : '2px 12px' }),
    dropdownIndicator: (base, state) => ({
      ...base,
      padding: plain ? 2 : 8,
      color: '#8e8ea0',
      transform: state.selectProps.menuIsOpen ? 'rotate(180deg)' : undefined,
      transition: 'transform 0.15s ease'
    }),
    menu: (base, state) => ({
      ...base,
      ...dark.menu?.(base, state),
      // Short fields would break every option into several lines
      minWidth: plain ? 260 : 180
    }),
    menuList: (base, state) => ({
      ...base,
      ...dark.menuList?.(base, state),
      maxHeight: Math.min(state.maxHeight, 320)
    }),
    option: (base, state) => ({
      ...base,
      ...dark.option?.(base, state),
      overflowWrap: 'anywhere',
      '@media (max-width: 640px)': { padding: '11px 12px', fontSize: 15 }
    }),
    groupHeading: (base) => ({
      ...base,
      color: '#cfa9ff',
      fontSize: 12,
      fontWeight: 600,
      textTransform: 'none'
    })
  }
}
