import React, { memo } from 'react'
import { IGuitarTab, SortMode } from '../../../shared/types'
import { CloudDownload, Square, SquareCheck } from 'lucide-react'
import { Icons } from '../components/Icons'
import { FillingLine } from '../components/Loader'
import { getFileType } from '../../../shared/fileType'
import { titleOf } from '../../../shared/tabName'
import { getTagColor } from '../utils/tagUtils'

const getFileIcon = (filename: string): React.JSX.Element => {
  const type = getFileType(filename)
  switch (type) {
    case 'pdf':
      return <Icons.FileText size={20} />
    case 'gp':
      // Use FileAudio or Music as a proxy for Guitar Pro files
      return <Icons.FileAudio size={20} />
    case 'txt':
      return <Icons.FileText size={20} /> // Or maybe a different icon if we had one, but FileText is fine
    default:
      return <Icons.File size={20} />
  }
}

const formatPlayDuration = (totalSeconds?: number): string | null => {
  if (!totalSeconds || totalSeconds <= 0) return null
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

// One shared formatter: creating one per date is what makes toLocaleDateString slow
const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
})

const formatDate = (dateString?: string): string => {
  if (!dateString) return ''
  const date = new Date(dateString)
  return isNaN(date.getTime()) ? '' : dateFormat.format(date)
}

export interface TabRowActions {
  press: (tab: IGuitarTab) => void
  contextMenu: (e: React.MouseEvent, tab: IGuitarTab) => void
  touchStart: (e: React.TouchEvent, tab: IGuitarTab) => void
  touchMove: (e: React.TouchEvent) => void
  touchEnd: (e: React.TouchEvent) => void
  toggleFavorite: (e: React.MouseEvent, tab: IGuitarTab) => void
  download: (e: React.MouseEvent, tab: IGuitarTab) => void
  edit: (e: React.MouseEvent, tab: IGuitarTab) => void
  remove: (e: React.MouseEvent, tab: IGuitarTab) => void
  toggleCapo: (capo: string) => void
  toggleTag: (tag: string) => void
  toggleStatus: (status: string) => void
}

interface TabRowProps {
  tab: IGuitarTab
  opening: boolean
  sortMode: SortMode
  capoFilter: string
  selectedTags: string[]
  selectedStatuses: string[]
  /** Undefined while nothing is being selected. */
  selected?: boolean
  /** Whether the tab can be opened without a connection. */
  onDevice?: 'kept' | 'recent'
  offline: boolean
  /** Must keep the same identity between renders, or every row renders again. */
  actions: TabRowActions
}

/** One library row. Memoised: the list can be long and its parent renders on every keystroke. */
export const TabRow = memo(function TabRow({
  tab,
  opening,
  sortMode,
  capoFilter,
  selectedTags,
  selectedStatuses,
  selected,
  onDevice,
  offline,
  actions
}: TabRowProps): React.JSX.Element {
  const title = titleOf(tab)
  const artist = tab.attributes?.artist
  return (
    <tr
      data-flip-id={tab.id}
      className={`tab-row ${opening ? 'tab-row-opening' : ''} ${selected ? 'tab-row-selected' : ''} ${offline && !onDevice ? 'tab-row-away' : ''}`}
      aria-selected={selected}
      style={{
        borderBottom: '1px solid #2b2b36',
        cursor: opening ? 'default' : 'pointer',
        WebkitTouchCallout: 'none',
        userSelect: 'none'
      }}
      onClick={() => actions.press(tab)}
      onContextMenu={(e) => actions.contextMenu(e, tab)}
      onTouchStart={(e) => actions.touchStart(e, tab)}
      onTouchMove={actions.touchMove}
      onTouchEnd={actions.touchEnd}
      onTouchCancel={actions.touchEnd}
      title={opening ? 'Opening tab...' : 'Click to open (or hold / right-click for options)'}
    >
      <td
        className="cell-main"
        style={{
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 12
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: opening ? 'rgba(187, 134, 252, 0.2)' : 'rgba(187, 134, 252, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#bb86fc',
            flexShrink: 0
          }}
        >
          {selected === undefined ? (
            getFileIcon(tab.name)
          ) : selected ? (
            <SquareCheck size={20} aria-label="Selected" />
          ) : (
            <Square size={20} aria-label="Not selected" />
          )}
        </div>
        <FillingLine active={opening} />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minWidth: 0,
            gap: 3
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minWidth: 0
            }}
          >
            <span
              className="tab-name"
              style={{
                fontWeight: 500,
                fontSize: 14,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {title}
            </span>
            {artist && !title.toLowerCase().includes(artist.toLowerCase()) && (
              <span className="tab-artist">{artist}</span>
            )}
            {onDevice === 'kept' && (
              <span className="tab-kept" title="Kept on this device">
                <CloudDownload size={14} aria-label="Kept on this device" />
              </span>
            )}
            {tab.attributes?.tempo && tab.attributes.tempo > 0 ? (
              <span
                className="tempo-inline-text"
                style={{
                  fontSize: 12,
                  fontWeight: 400,
                  color: '#8e8ea0',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  flexShrink: 0,
                  letterSpacing: '0.01em'
                }}
                title={`Tempo: ${tab.attributes.tempo} BPM`}
              >
                <span style={{ fontSize: 13, color: '#bb86fc', lineHeight: 1 }}>♩</span>
                <span>{tab.attributes.tempo} BPM</span>
              </span>
            ) : null}
          </div>

          {((tab.attributes?.capo && tab.attributes.capo > 0) ||
            (tab.attributes?.tags && tab.attributes.tags.length > 0)) && (
            <div
              className="desktop-only-inline-badges"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                flexWrap: 'wrap',
                marginTop: 2
              }}
            >
              {tab.attributes?.capo && tab.attributes.capo > 0
                ? (() => {
                    const isCapoFiltered = capoFilter === String(tab.attributes.capo)
                    return (
                      <span
                        className="table-badge capo-badge"
                        onClick={(e) => {
                          e.stopPropagation()
                          actions.toggleCapo(String(tab.attributes.capo))
                        }}
                        title={
                          isCapoFiltered
                            ? 'Remove Capo filter'
                            : `Filter by Capo ${tab.attributes.capo}`
                        }
                        style={{
                          cursor: 'pointer',
                          ...(isCapoFiltered
                            ? {
                                borderColor: '#bb86fc',
                                color: '#bb86fc',
                                background: 'rgba(187, 134, 252, 0.2)',
                                boxShadow: '0 0 6px rgba(187, 134, 252, 0.4)'
                              }
                            : {})
                        }}
                      >
                        Capo {tab.attributes.capo}
                      </span>
                    )
                  })()
                : null}
              {tab.attributes?.tags?.map((tagName: string) => {
                const tagColor = getTagColor(tagName, tab.attributes?.tagColors?.[tagName])
                const isFiltered = selectedTags.includes(tagName)
                return (
                  <span
                    key={tagName}
                    className="table-badge tag-badge"
                    onClick={(e) => {
                      e.stopPropagation()
                      actions.toggleTag(tagName)
                    }}
                    title={isFiltered ? `Remove filter "${tagName}"` : `Filter by tag "${tagName}"`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '2px 7px',
                      borderRadius: 10,
                      fontSize: 11,
                      fontWeight: 500,
                      backgroundColor: tagColor.bg,
                      border: `1px solid ${isFiltered ? '#fff' : tagColor.border}`,
                      color: tagColor.color,
                      boxShadow: isFiltered ? `0 0 6px ${tagColor.color}` : 'none'
                    }}
                  >
                    <span
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        backgroundColor: tagColor.color
                      }}
                    />
                    {tagName}
                  </span>
                )
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`icon-btn ghost tab-favorite-btn ${tab.attributes?.isFavorite ? 'favorited' : ''}`}
          onClick={(e) => actions.toggleFavorite(e, tab)}
          aria-pressed={!!tab.attributes?.isFavorite}
          aria-label={tab.attributes?.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <Icons.Star size={18} fill={tab.attributes?.isFavorite ? '#ffb74d' : 'transparent'} />
        </button>
      </td>

      <td
        className="desktop-only"
        title={tab.attributes?.tuning || 'Standard'}
        style={{
          padding: '14px 16px',
          color: '#888',
          fontSize: 13,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: 150
        }}
      >
        {tab.attributes?.tuning || 'Standard'}
      </td>

      <td
        className="desktop-only"
        style={{
          padding: '10px 16px',
          whiteSpace: 'nowrap',
          verticalAlign: 'middle'
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
            justifyContent: 'center'
          }}
        >
          {/* Status Tag */}
          {tab.attributes?.status && tab.attributes.status !== 'None'
            ? (() => {
                const status = tab.attributes.status
                const isFiltered = selectedStatuses.includes(status)
                return (
                  <div>
                    <span
                      className="status-badge"
                      onClick={(e) => {
                        e.stopPropagation()
                        actions.toggleStatus(status)
                      }}
                      title={
                        isFiltered ? `Remove filter "${status}"` : `Filter by status "${status}"`
                      }
                      style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        borderRadius: 4,
                        fontSize: 10,
                        fontWeight: 600,
                        background:
                          status === 'Learned'
                            ? 'rgba(76, 175, 80, 0.18)'
                            : status === 'Learning'
                              ? 'rgba(255, 193, 7, 0.18)'
                              : 'rgba(255, 255, 255, 0.08)',
                        color:
                          status === 'Learned'
                            ? '#4caf50'
                            : status === 'Learning'
                              ? '#ffc107'
                              : '#aaa',
                        border: isFiltered
                          ? `1px solid ${status === 'Learned' ? '#4caf50' : status === 'Learning' ? '#ffc107' : '#aaa'}`
                          : '1px solid transparent',
                        boxShadow: isFiltered
                          ? `0 0 6px ${status === 'Learned' ? 'rgba(76, 175, 80, 0.4)' : status === 'Learning' ? 'rgba(255, 193, 7, 0.4)' : 'rgba(255, 255, 255, 0.2)'}`
                          : 'none'
                      }}
                    >
                      {status}
                    </span>
                  </div>
                )
              })()
            : null}

          {/* Practice Time: ALWAYS shown when > 0 */}
          {tab.attributes?.secondsPlayed && tab.attributes.secondsPlayed > 0 ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
                color: '#9e9eb0'
              }}
              title={`Total practice time: ${formatPlayDuration(tab.attributes.secondsPlayed)}`}
            >
              <Icons.Clock size={12} style={{ color: '#bb86fc', flexShrink: 0 }} />
              <span>{formatPlayDuration(tab.attributes.secondsPlayed)}</span>
              {sortMode === 'played' && (tab.attributes?.timesPlayed || 0) > 0 && (
                <span style={{ color: '#666', fontSize: 11 }}>({tab.attributes.timesPlayed}x)</span>
              )}
            </div>
          ) : null}

          {/* Secondary info (Viewed / Added / Plays) - independent of practice time */}
          {sortMode === 'created' && tab.attributes?.createdAt ? (
            <div style={{ fontSize: 11, color: '#777' }}>
              Added {formatDate(tab.attributes.createdAt)}
            </div>
          ) : sortMode === 'played' &&
            (tab.attributes?.timesPlayed || 0) > 0 &&
            !(tab.attributes?.secondsPlayed && tab.attributes.secondsPlayed > 0) ? (
            <div style={{ fontSize: 12, color: '#888' }}>
              {tab.attributes.timesPlayed} play
              {tab.attributes.timesPlayed !== 1 ? 's' : ''}
            </div>
          ) : tab.attributes?.lastAccessed ? (
            <div style={{ fontSize: 11, color: '#777' }}>
              Viewed {formatDate(tab.attributes.lastAccessed)}
            </div>
          ) : (!tab.attributes?.status || tab.attributes.status === 'None') &&
            (!tab.attributes?.secondsPlayed || tab.attributes.secondsPlayed <= 0) ? (
            <span style={{ color: '#555', fontSize: 13 }}>-</span>
          ) : null}
        </div>
      </td>

      <td
        className="cell-actions"
        style={{ padding: '14px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 4
          }}
        >
          <button
            type="button"
            className="icon-btn ghost tab-download-btn"
            onClick={(e) => actions.download(e, tab)}
            title="Download Tab"
            aria-label="Download tab"
          >
            <Icons.Download size={18} />
          </button>
          <button
            type="button"
            className="icon-btn ghost tab-edit-btn"
            onClick={(e) => actions.edit(e, tab)}
            title="Edit Details"
            aria-label="Edit details"
          >
            <Icons.Edit size={18} />
          </button>
          <button
            type="button"
            className="icon-btn ghost tab-delete-btn"
            onClick={(e) => actions.remove(e, tab)}
            title="Delete Tab"
            aria-label="Delete tab"
          >
            <Icons.Trash2 size={18} />
          </button>
          <button
            type="button"
            className="icon-btn ghost tab-more-btn"
            onClick={(e) => actions.contextMenu(e, tab)}
            title="Quick Options"
            aria-label="More options"
          >
            <Icons.MoreVertical size={18} />
          </button>
        </div>
      </td>

      <td className="cell-metadata mobile-only">
        <div className="metadata-row">
          {/* Tag chips */}
          {tab.attributes?.tags?.map((tagName: string) => {
            const tagColor = getTagColor(tagName, tab.attributes?.tagColors?.[tagName])
            const isFiltered = selectedTags.includes(tagName)
            return (
              <span
                key={tagName}
                className="metadata-chip tag-chip"
                onClick={(e) => {
                  e.stopPropagation()
                  actions.toggleTag(tagName)
                }}
                style={{
                  backgroundColor: tagColor.bg,
                  borderColor: isFiltered ? '#fff' : tagColor.border,
                  color: tagColor.color
                }}
              >
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: '50%',
                    backgroundColor: tagColor.color
                  }}
                />
                {tagName}
              </span>
            )
          })}

          {/* Capo chip - only when > 0 */}
          {tab.attributes?.capo && tab.attributes.capo > 0
            ? (() => {
                const isCapoFiltered = capoFilter === String(tab.attributes.capo)
                return (
                  <span
                    className="metadata-chip capo-chip"
                    onClick={(e) => {
                      e.stopPropagation()
                      actions.toggleCapo(String(tab.attributes.capo))
                    }}
                    title={
                      isCapoFiltered
                        ? 'Remove Capo filter'
                        : `Filter by Capo ${tab.attributes.capo}`
                    }
                    style={{
                      cursor: 'pointer',
                      ...(isCapoFiltered
                        ? {
                            borderColor: '#bb86fc',
                            color: '#bb86fc',
                            background: 'rgba(187, 134, 252, 0.2)',
                            boxShadow: '0 0 6px rgba(187, 134, 252, 0.4)'
                          }
                        : {})
                    }}
                  >
                    Capo {tab.attributes.capo}
                  </span>
                )
              })()
            : null}

          {/* Tempo chip - only when > 0 */}
          {tab.attributes?.tempo && tab.attributes.tempo > 0 ? (
            <span className="metadata-chip tempo-chip">♩ {tab.attributes.tempo} BPM</span>
          ) : null}

          {/* Practice time chip - ALWAYS when > 0 */}
          {tab.attributes?.secondsPlayed && tab.attributes.secondsPlayed > 0 ? (
            <span className="metadata-chip time-chip">
              <Icons.Clock size={11} style={{ color: '#bb86fc', flexShrink: 0 }} />
              {formatPlayDuration(tab.attributes.secondsPlayed)}
            </span>
          ) : null}

          {/* Viewed date chip */}
          {tab.attributes?.lastAccessed && (
            <span className="metadata-chip date-chip">
              Viewed {formatDate(tab.attributes.lastAccessed)}
            </span>
          )}

          {/* Status badge chip */}
          {tab.attributes?.status && tab.attributes.status !== 'None'
            ? (() => {
                const status = tab.attributes.status
                const isFiltered = selectedStatuses.includes(status)
                return (
                  <span
                    className="status-badge"
                    onClick={(e) => {
                      e.stopPropagation()
                      actions.toggleStatus(status)
                    }}
                    title={
                      isFiltered ? `Remove filter "${status}"` : `Filter by status "${status}"`
                    }
                    style={{
                      cursor: 'pointer',
                      padding: '2px 7px',
                      borderRadius: 5,
                      fontSize: 10,
                      fontWeight: 600,
                      background:
                        status === 'Learned'
                          ? 'rgba(76, 175, 80, 0.2)'
                          : status === 'Learning'
                            ? 'rgba(255, 193, 7, 0.2)'
                            : 'rgba(255, 255, 255, 0.1)',
                      color:
                        status === 'Learned'
                          ? '#4caf50'
                          : status === 'Learning'
                            ? '#ffc107'
                            : '#aaa',
                      border: isFiltered
                        ? `1px solid ${status === 'Learned' ? '#4caf50' : status === 'Learning' ? '#ffc107' : '#aaa'}`
                        : '1px solid transparent',
                      boxShadow: isFiltered
                        ? `0 0 6px ${status === 'Learned' ? 'rgba(76, 175, 80, 0.4)' : status === 'Learning' ? 'rgba(255, 193, 7, 0.4)' : 'rgba(255, 255, 255, 0.2)'}`
                        : 'none'
                    }}
                  >
                    {status}
                  </span>
                )
              })()
            : null}
        </div>
      </td>
    </tr>
  )
})
