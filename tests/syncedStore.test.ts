import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SyncedStore } from '../src/renderer/src/services/syncedStore'
import { mergeSessions, parseSessions } from '../src/shared/practice'
import type { IPlaySession, IStoredDoc } from '../src/shared/types'

const session = (id: string): IPlaySession => ({
  id,
  ts: `2026-01-01T10:00:00.${id.padStart(3, '0')}Z`,
  fid: 'tab',
  fn: 'Song',
  dur: 60
})

class FakeCloud {
  docs: IStoredDoc[] = []
  online = true
  writes = 0
  private next = 1

  readDoc = async (): Promise<{ success: boolean; docs?: IStoredDoc[] }> =>
    this.online ? { success: true, docs: structuredClone(this.docs) } : { success: false }

  writeDoc = async (
    _name: string,
    data: unknown,
    replaces: string[]
  ): Promise<{ success: boolean }> => {
    if (!this.online) return { success: false }
    this.writes++
    this.docs = this.docs.filter((d) => !replaces.includes(d.id))
    this.docs.push({ id: String(this.next++), data: structuredClone(data) })
    return { success: true }
  }

  get ids(): (string | undefined)[] {
    return mergeSessions(...this.docs.map((d) => parseSessions(d.data))).map((s) => s.id)
  }
}

const device = (cloud: FakeCloud): SyncedStore<IPlaySession> => {
  let saved: { items: unknown; pending: boolean } | undefined
  return new SyncedStore<IPlaySession>({
    name: 'play_sessions.json',
    remote: cloud,
    local: { get: async () => saved, set: async (value) => (saved = structuredClone(value)) },
    parse: parseSessions,
    serialize: (sessions) => ({ sessions }),
    merge: mergeSessions
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('SyncedStore', () => {
  it('keeps what both devices added', async () => {
    const cloud = new FakeCloud()
    const [phone, laptop] = [device(cloud), device(cloud)]
    await Promise.all([phone.load(), laptop.load()])
    await phone.put(session('1'))
    await laptop.put(session('2'))
    await phone.flush()
    await laptop.flush()
    expect(cloud.ids).toEqual(['1', '2'])
    expect(await phone.load(true)).toHaveLength(2)
  })

  it('never replaces a history it could not read', async () => {
    const cloud = new FakeCloud()
    cloud.docs = [{ id: 'x', data: { sessions: [session('1'), session('2')] } }]
    cloud.online = false
    const phone = device(cloud)
    await phone.load()
    await phone.put(session('3'))
    expect(await phone.flush()).toBe(false)
    expect(phone.hasUnsavedChanges).toBe(true)
    cloud.online = true
    expect(await phone.flush()).toBe(true)
    expect(cloud.ids).toEqual(['1', '2', '3'])
  })

  it('leaves a damaged file alone', async () => {
    const cloud = new FakeCloud()
    cloud.docs = [{ id: 'x', data: 'not a history' }]
    const phone = device(cloud)
    await phone.put(session('1'))
    expect(await phone.flush()).toBe(false)
    expect(cloud.docs[0].id).toBe('x')
  })

  it('joins two copies left behind in the cloud', async () => {
    const cloud = new FakeCloud()
    cloud.docs = [
      { id: 'x', data: [session('1')] },
      { id: 'y', data: { sessions: [session('2')] } }
    ]
    expect(await device(cloud).load()).toHaveLength(2)
    expect(cloud.docs).toHaveLength(1)
    expect(cloud.ids).toEqual(['1', '2'])
  })

  it('does not write when nothing changed', async () => {
    const cloud = new FakeCloud()
    cloud.docs = [{ id: 'x', data: [session('1')] }]
    const phone = device(cloud)
    await phone.load()
    await phone.load(true)
    expect(cloud.writes).toBe(0)
  })

  it('saves by itself a moment after a change', async () => {
    const cloud = new FakeCloud()
    await device(cloud).put(session('1'))
    expect(cloud.writes).toBe(0)
    await vi.advanceTimersByTimeAsync(5000)
    expect(cloud.ids).toEqual(['1'])
  })
})
