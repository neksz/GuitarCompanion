import React, { useRef, useState } from 'react'
import { Eraser, Highlighter, Pencil, Trash2, Undo2, X } from 'lucide-react'
import { confirmDelete } from '../services/dialogs'
import { create } from 'zustand'
import type { IDrawingStroke } from '../../../shared/practice'
import { findRecord, saveRecord, useRecords } from '../services/practiceStore'

export type DrawingTool = 'pen' | 'highlight' | 'erase'

const COLORS = ['#e53935', '#1e66f5', '#2e9d4d', '#ffb300']
const usePen = create<{ color: string }>(() => ({ color: COLORS[0] }))

const drawingId = (fid: string, page: number): string => `drawing:${fid}:${page}`

const saveStrokes = (fid: string, page: number, strokes: IDrawingStroke[]): void =>
  void saveRecord({ id: drawingId(fid, page), kind: 'drawing', fid, page, strokes })

const strokesOf = (fid: string, page: number): IDrawingStroke[] =>
  findRecord('drawing', drawingId(fid, page))?.strokes ?? []

/** Strokes are stored for the upright page, so they have to turn with it. */
function rotatePoint(x: number, y: number, rotation: number): [number, number] {
  switch (((rotation % 360) + 360) % 360) {
    case 90:
      return [1 - y, x]
    case 180:
      return [1 - x, 1 - y]
    case 270:
      return [y, 1 - x]
    default:
      return [x, y]
  }
}

const round = (n: number): number => Math.round(n * 10_000) / 10_000
const ERASE_DISTANCE = 0.02

interface DrawingLayerProps {
  fid: string
  page: number
  rotation: number
  tool: DrawingTool | null
}

/** Pen and highlighter marks over a page. They are stored apart, so the PDF never changes. */
export const DrawingLayer: React.FC<DrawingLayerProps> = ({ fid, page, rotation, tool }) => {
  const saved = useRecords('drawing', fid).find((d) => d.page === page)?.strokes ?? []
  const [current, setCurrent] = useState<IDrawingStroke | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const color = usePen((s) => s.color)

  if (!tool && saved.length === 0) return null

  const locate = (e: { clientX: number; clientY: number }): [number, number] => {
    const rect = svgRef.current!.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
    return rotatePoint(x, y, -rotation)
  }

  const eraseAt = (x: number, y: number): void => {
    const near = (s: IDrawingStroke): boolean => {
      for (let i = 0; i < s.points.length; i += 2) {
        if (Math.hypot(s.points[i] - x, s.points[i + 1] - y) < ERASE_DISTANCE) return true
      }
      return false
    }
    const strokes = strokesOf(fid, page)
    const kept = strokes.filter((s) => !near(s))
    if (kept.length < strokes.length) saveStrokes(fid, page, kept)
  }

  const handleDown = (e: React.PointerEvent): void => {
    if (!tool || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const [x, y] = locate(e)
    if (tool === 'erase') eraseAt(x, y)
    else setCurrent({ tool, color, points: [round(x), round(y)] })
  }

  const handleMove = (e: React.PointerEvent): void => {
    if (!tool || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const [x, y] = locate(e)
    if (tool === 'erase') return eraseAt(x, y)
    setCurrent((stroke) => {
      if (!stroke) return stroke
      const [lastX, lastY] = stroke.points.slice(-2)
      if (Math.hypot(lastX - x, lastY - y) < 0.002) return stroke
      return { ...stroke, points: [...stroke.points, round(x), round(y)] }
    })
  }

  const handleUp = (): void => {
    if (!current) return
    saveStrokes(fid, page, [...strokesOf(fid, page), current])
    setCurrent(null)
  }

  const path = (points: number[]): string => {
    let d = ''
    for (let i = 0; i < points.length; i += 2) {
      const [x, y] = rotatePoint(points[i], points[i + 1], rotation)
      d += `${i === 0 ? 'M' : 'L'}${x * 1000} ${y * 1000}`
    }
    // A tap is a dot. A line of no length only shows up when it is drawn back to itself.
    return points.length === 2 ? `${d}l0.1 0` : d
  }

  return (
    <svg
      ref={svgRef}
      className={`drawing-layer ${tool ?? ''}`}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden="true"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={() => setCurrent(null)}
    >
      {[...saved, ...(current ? [current] : [])].map((stroke, i) => (
        <path key={i} className={stroke.tool} d={path(stroke.points)} stroke={stroke.color} />
      ))}
    </svg>
  )
}

interface DrawingToolbarProps {
  fid: string
  pages: number[]
  tool: DrawingTool
  onToolChange: (tool: DrawingTool | null) => void
}

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  fid,
  pages,
  tool,
  onToolChange
}) => {
  const color = usePen((s) => s.color)
  const drawings = useRecords('drawing', fid).filter(
    (d) => pages.includes(d.page) && d.strokes.length > 0
  )
  const latest = [...drawings].sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const tools: [DrawingTool, string, React.ReactNode][] = [
    ['pen', 'Pen', <Pencil key="pen" size={17} />],
    ['highlight', 'Highlighter', <Highlighter key="highlight" size={17} />],
    ['erase', 'Eraser', <Eraser key="erase" size={17} />]
  ]
  return (
    <div className="drawing-toolbar" role="toolbar" aria-label="Drawing">
      {tools.map(([id, label, icon]) => (
        <button
          key={id}
          type="button"
          className={tool === id ? 'on' : ''}
          aria-pressed={tool === id}
          aria-label={label}
          title={label}
          onClick={() => onToolChange(id)}
        >
          {icon}
        </button>
      ))}
      <span className="divider" />
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          className={`swatch ${color === c ? 'on' : ''}`}
          aria-pressed={color === c}
          aria-label={`Color ${COLORS.indexOf(c) + 1}`}
          onClick={() => {
            usePen.setState({ color: c })
            if (tool === 'erase') onToolChange('pen')
          }}
        >
          <span style={{ background: c }} />
        </button>
      ))}
      <span className="divider" />
      <button
        type="button"
        aria-label="Undo"
        title="Undo"
        disabled={!latest}
        onClick={() => latest && saveStrokes(fid, latest.page, latest.strokes.slice(0, -1))}
      >
        <Undo2 size={17} />
      </button>
      <button
        type="button"
        aria-label="Clear page"
        title="Clear page"
        disabled={!latest}
        onClick={async () => {
          if (await confirmDelete('Clear page', 'Remove all drawings from this page?', 'Remove')) {
            drawings.forEach((d) => saveStrokes(fid, d.page, []))
          }
        }}
      >
        <Trash2 size={17} />
      </button>
      <button type="button" aria-label="Stop drawing" onClick={() => onToolChange(null)}>
        <X size={17} />
      </button>
    </div>
  )
}
