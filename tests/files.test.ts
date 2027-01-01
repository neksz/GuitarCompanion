import { describe, expect, it } from 'vitest'
import { filesToDrop } from '../src/renderer/src/services/offlineFiles'
import { getFileType, stripTabExtension } from '../src/shared/fileType'
import { isHiddenFile } from '../src/shared/megaFolder'
import { trainerSpeed } from '../src/shared/speedTrainer'
import { decodeText } from '../src/shared/text'

describe('file names', () => {
  it('knows the types', () => {
    expect(getFileType('a.PDF')).toBe('pdf')
    expect(getFileType('a.gpx')).toBe('gp')
    expect(getFileType('a.musicxml')).toBe('gp')
    expect(getFileType('a.txt')).toBe('txt')
    expect(getFileType('a.docx')).toBe('other')
  })
  it('removes only known extensions', () => {
    expect(stripTabExtension('St. Anger.gp5')).toBe('St. Anger')
    expect(stripTabExtension('St. Anger')).toBe('St. Anger')
  })
  it('hides the app’s own files', () => {
    expect(isHiddenFile('practice_data.json')).toBe(true)
    expect(isHiddenFile('gc-recording-1.webm')).toBe(true)
    expect(isHiddenFile('song.gp')).toBe(false)
  })
})

describe('text tabs', () => {
  it('reads UTF-8 and older files', () => {
    expect(decodeText(new TextEncoder().encode('Café'))).toBe('Café')
    expect(decodeText(new Uint8Array([0x43, 0x61, 0x66, 0xe9]))).toBe('Café')
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x41, 0x00]))).toBe('A')
  })
})

describe('speed trainer', () => {
  const trainer = { from: 60, step: 5, to: 72, every: 3 }
  it('gets faster every few repeats and stops at the target', () => {
    expect([0, 2, 3, 6, 9, 50].map((n) => trainerSpeed(trainer, n))).toEqual([
      60, 60, 65, 70, 72, 72
    ])
  })
})

describe('tabs kept on the device', () => {
  const file = (n: number, size = 1, pinned = false): Parameters<typeof filesToDrop>[0][0] => ({
    id: String(n),
    size,
    usedAt: n,
    pinned
  })
  it('drops the oldest, but never pinned ones or the newest', () => {
    const files = Array.from({ length: 42 }, (_, i) => file(i, 1, i === 0))
    expect(filesToDrop(files)).toEqual(['1'])
    expect(filesToDrop([file(1, 1e9)])).toEqual([])
    expect(filesToDrop([file(1, 2e8), file(2, 2e8)])).toEqual(['1'])
  })
})
