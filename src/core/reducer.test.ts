import { describe, expect, it } from 'vitest'
import { REFERENCE_TICKET_ID, createInitialState } from './initial.ts'
import { reduce } from './reducer.ts'
import { getActiveUnit, getEffectiveNow, getWarrantyStatus } from './selectors.ts'
import { DAY_MS, type AppEvent, type AppState, type DefectTicket } from './types.ts'

const NOW = 1_800_000_000_000
const HOUR_MS = 3_600_000
const NEW_HASH = '0123456789abcdef'

const initial = () => createInitialState(NOW)
const run = (state: AppState, ...events: AppEvent[]) => events.reduce((s, e) => reduce(s, e, NOW), state)
const ticket = (s: AppState, id: string) => s.tickets.find((t) => t.id === id) as DefectTicket

const defect = (over: Partial<Extract<AppEvent, { type: 'SUBMIT_DEFECT' }>> = {}): AppEvent => ({
  type: 'SUBMIT_DEFECT',
  draft: { category: 'Finishing', description: 'Cat mengelupas di dinding', room: 'Kamar Depan' },
  pin: { xPct: 10, yPct: 90 },
  capturedAt: NOW - HOUR_MS,
  photoFingerprint: { hash64: NEW_HASH, photoUrl: 'blob:new' },
  ...over,
})

const start = (ticketId: string): AppEvent => ({ type: 'START_REPAIR', ticketId, assigneeName: 'Pak Budi', note: 'mulai' })
const proof = (ticketId: string): AppEvent => ({
  type: 'SUBMIT_REPAIR_PROOF',
  ticketId,
  afterPhotoFingerprint: 'fedcba9876543210',
  afterPhotoUrl: 'blob:after',
  repairNote: 'selesai',
})

describe('two-way ticket resolution (Requirement 5)', () => {
  it('START_REPAIR moves OPEN to IN_PROGRESS and records the assignee', () => {
    const t = ticket(run(initial(), start('#GK-2026-0142')), '#GK-2026-0142')
    expect(t.status).toBe('IN_PROGRESS')
    expect(t.assigneeName).toBe('Pak Budi')
  })

  it('START_REPAIR rejects blank assignee and non-startable statuses', () => {
    const s = initial()
    expect(reduce(s, { ...start('#GK-2026-0142'), assigneeName: '  ' } as AppEvent, NOW)).toBe(s)
    expect(reduce(s, start('#GK-2026-0138'), NOW)).toBe(s)
    expect(reduce(s, start('#GK-2026-0119'), NOW)).toBe(s)
  })

  it('SUBMIT_REPAIR_PROOF moves only IN_PROGRESS to AWAITING_BUYER_CONFIRMATION, never RESOLVED', () => {
    const s = initial()
    expect(reduce(s, proof('#GK-2026-0142'), NOW)).toBe(s) // still OPEN
    const t = ticket(run(s, start('#GK-2026-0142'), proof('#GK-2026-0142')), '#GK-2026-0142')
    expect(t.status).toBe('AWAITING_BUYER_CONFIRMATION')
    expect(t.afterPhoto?.hash64).toBe('fedcba9876543210')
    expect(t.resolvedAt).toBeNull()
  })

  it('SUBMIT_REPAIR_PROOF rejects invalid fingerprint or url', () => {
    const s = run(initial(), start('#GK-2026-0142'))
    expect(reduce(s, { ...proof('#GK-2026-0142'), afterPhotoFingerprint: 'zz' } as AppEvent, NOW)).toBe(s)
    expect(reduce(s, { ...proof('#GK-2026-0142'), afterPhotoUrl: '' } as AppEvent, NOW)).toBe(s)
  })

  it('SUBMIT_REPAIR_PROOF flags a recycled after photo against other tickets', () => {
    const s0 = initial()
    const reused = s0.tickets.find((t) => t.id === REFERENCE_TICKET_ID) as DefectTicket
    const s = run(s0, start('#GK-2026-0142'), { ...proof('#GK-2026-0142'), afterPhotoFingerprint: reused.beforePhoto.hash64 } as AppEvent)
    expect(ticket(s, '#GK-2026-0142').afterPhoto?.verification).toMatchObject({
      status: 'DUPLICATE_SUSPECTED',
      matchedTicketId: REFERENCE_TICKET_ID,
    })
  })

  it('BUYER_CONFIRM_RESOLVE resolves only AWAITING tickets and stores resolvedAt = effectiveNow', () => {
    let s = run(initial(), { type: 'FAST_FORWARD', deltaMs: 2 * DAY_MS })
    expect(reduce(s, { type: 'BUYER_CONFIRM_RESOLVE', ticketId: '#GK-2026-0142' }, NOW)).toBe(s)
    s = run(s, { type: 'BUYER_CONFIRM_RESOLVE', ticketId: '#GK-2026-0138' })
    const t = ticket(s, '#GK-2026-0138')
    expect(t.status).toBe('RESOLVED')
    expect(t.resolvedAt).toBe(getEffectiveNow(s, NOW))
  })

  it('RESOLVED is final: no event changes it except RESET_DEMO', () => {
    const s = initial()
    const id = '#GK-2026-0119'
    const events: AppEvent[] = [
      start(id),
      proof(id),
      { type: 'BUYER_CONFIRM_RESOLVE', ticketId: id },
      { type: 'BUYER_REJECT_REPAIR', ticketId: id, reason: 'x' },
    ]
    for (const e of events) expect(reduce(s, e, NOW)).toBe(s)
    expect(reduce(s, { type: 'RESET_DEMO' }, NOW)).toEqual(createInitialState(NOW))
  })

  it('BUYER_REJECT_REPAIR reopens, increments reopenCount by 1 and keeps slaDeadlineAt', () => {
    const s = initial()
    const before = ticket(s, '#GK-2026-0138')
    const t = ticket(run(s, { type: 'BUYER_REJECT_REPAIR', ticketId: '#GK-2026-0138', reason: 'Masih rembes' }), '#GK-2026-0138')
    expect(t.status).toBe('REOPENED')
    expect(t.reopenCount).toBe(before.reopenCount + 1)
    expect(t.slaDeadlineAt).toBe(before.slaDeadlineAt)
    expect(t.rejectReason).toBe('Masih rembes')
  })

  it('BUYER_REJECT_REPAIR needs a reason and an AWAITING ticket', () => {
    const s = initial()
    expect(reduce(s, { type: 'BUYER_REJECT_REPAIR', ticketId: '#GK-2026-0138', reason: ' ' }, NOW)).toBe(s)
    expect(reduce(s, { type: 'BUYER_REJECT_REPAIR', ticketId: '#GK-2026-0142', reason: 'x' }, NOW)).toBe(s)
  })

  it('a rejected ticket can be repaired again without resetting the SLA, and can then be confirmed', () => {
    const id = '#GK-2026-0138'
    const deadline = ticket(initial(), id).slaDeadlineAt
    const s = run(
      initial(),
      { type: 'BUYER_REJECT_REPAIR', ticketId: id, reason: 'Belum tuntas' },
      start(id),
      proof(id),
      { type: 'BUYER_CONFIRM_RESOLVE', ticketId: id },
    )
    const t = ticket(s, id)
    expect(t.status).toBe('RESOLVED')
    expect(t.slaDeadlineAt).toBe(deadline)
    expect(t.reopenCount).toBe(1)
  })

  it('ignores unknown ticket ids', () => {
    const s = initial()
    for (const e of [start('#NOPE'), proof('#NOPE'), { type: 'BUYER_CONFIRM_RESOLVE', ticketId: '#NOPE' }] as AppEvent[]) {
      expect(reduce(s, e, NOW)).toBe(s)
    }
  })
})

describe('SUBMIT_DEFECT online (Requirement 6.2, 6.3, 6.4)', () => {
  it('creates an OPEN ticket on the active unit with classification, SLA and verification', () => {
    const s = run(initial(), defect({ draft: { category: 'Atap', description: 'Atap bocor deras', room: 'Kamar' } }))
    expect(s.tickets).toHaveLength(initial().tickets.length + 1)
    const t = s.tickets[s.tickets.length - 1]
    expect(t.id).toBe('#GK-2026-0143')
    expect(t.sipetrukId).toBe('SPK-2026-JB-04819')
    expect(t.status).toBe('OPEN')
    expect(t.severity).toBe('CRITICAL')
    expect(t.slaDeadlineAt).toBe(NOW + 3 * DAY_MS)
    expect(t.capturedAt).toBe(NOW - HOUR_MS)
    expect(t.beforePhoto.verification.status).toBe('VERIFIED_ORIGINAL')
    expect(s.nextTicketSeq).toBe(144)
  })

  it('flags a near-identical photo as DUPLICATE_SUSPECTED against the closest ticket', () => {
    const base = initial()
    const hash = ticket(base, '#GK-2026-0142').beforePhoto.hash64
    const s = run(base, defect({ photoFingerprint: { hash64: hash, photoUrl: 'blob:x' } }))
    const t = s.tickets[s.tickets.length - 1]
    expect(t.beforePhoto.verification).toEqual({ status: 'DUPLICATE_SUSPECTED', similarityPct: 100, matchedTicketId: '#GK-2026-0142' })
  })

  it('rejects capturedAt after the warranty deadline', () => {
    const s = initial()
    const deadline = (getActiveUnit(s) as { bastSignedAt: number }).bastSignedAt + 100 * DAY_MS
    expect(reduce(s, defect({ capturedAt: deadline + 1 }), NOW)).toBe(s)
    expect(run(s, defect({ capturedAt: deadline })).tickets).toHaveLength(s.tickets.length + 1)
  })

  it.each([
    ['pin x above 100', { pin: { xPct: 100.1, yPct: 0 } }],
    ['pin y below 0', { pin: { xPct: 0, yPct: -1 } }],
    ['pin NaN', { pin: { xPct: Number.NaN, yPct: 0 } }],
    ['capturedAt NaN', { capturedAt: Number.NaN }],
    ['short hash', { photoFingerprint: { hash64: 'abc', photoUrl: 'u' } }],
    ['empty description', { draft: { category: 'c', description: '  ', room: 'r' } }],
  ])('returns the same state for invalid input: %s', (_name, over) => {
    const s = initial()
    expect(reduce(s, defect(over as never), NOW)).toBe(s)
  })

  it('accepts pins on the 0 and 100 boundaries', () => {
    const s = run(initial(), defect({ pin: { xPct: 0, yPct: 100 } }))
    expect(s.tickets[s.tickets.length - 1].pin).toEqual({ xPct: 0, yPct: 100 })
  })
})

describe('offline queue (Requirement 6)', () => {
  const offline = (): AppState => run(initial(), { type: 'SET_OFFLINE_MODE', isOffline: true })

  it('queues a valid report and keeps capturedAt, without adding a ticket', () => {
    const s0 = offline()
    const captured = NOW - 3 * HOUR_MS
    const s = run(s0, defect({ capturedAt: captured }))
    expect(s.tickets).toHaveLength(s0.tickets.length)
    expect(s.offlineQueue).toHaveLength(1)
    expect(s.offlineQueue[0].capturedAt).toBe(captured)
    expect(s.offlineQueue[0].sipetrukId).toBe('SPK-2026-JB-04819')
  })

  it('does not queue reports captured after the warranty deadline or with invalid input', () => {
    const s0 = offline()
    expect(reduce(s0, defect({ capturedAt: NOW + 100 * DAY_MS }), NOW)).toBe(s0)
    expect(reduce(s0, defect({ pin: { xPct: 101, yPct: 0 } }), NOW)).toBe(s0)
  })

  it('SYNC while offline changes nothing', () => {
    const s = run(offline(), defect())
    expect(reduce(s, { type: 'SYNC_OFFLINE_QUEUE' }, NOW)).toBe(s)
    expect(s.offlineQueue).toHaveLength(1)
  })

  it('SYNC while online materializes all items in order, keeps capturedAt and clears the queue', () => {
    const s0 = offline()
    const c1 = NOW - 5 * HOUR_MS
    const c2 = NOW - 2 * HOUR_MS
    const queued = run(
      s0,
      defect({ capturedAt: c1, draft: { category: 'Finishing', description: 'Cat pertama', room: 'A' } }),
      defect({ capturedAt: c2, draft: { category: 'Finishing', description: 'Cat kedua', room: 'B' }, photoFingerprint: { hash64: 'a1b2c3d4e5f60718', photoUrl: 'u2' } }),
    )
    expect(queued.offlineQueue).toHaveLength(2)
    const s = run(queued, { type: 'SET_OFFLINE_MODE', isOffline: false }, { type: 'SYNC_OFFLINE_QUEUE' })
    expect(s.offlineQueue).toEqual([])
    expect(s.tickets).toHaveLength(s0.tickets.length + 2)
    const [a, b] = s.tickets.slice(-2)
    expect(a.capturedAt).toBe(c1)
    expect(b.capturedAt).toBe(c2)
    expect(a.beforePhoto.capturedAt).toBe(c1)
    expect(a.description).toContain('pertama')
    expect(b.description).toContain('kedua')
    expect(a.status).toBe('OPEN')
  })

  it('keeps warranty rights when sync happens after the warranty expired (uses capturedAt, not sync time)', () => {
    const queued = run(offline(), defect({ capturedAt: NOW - HOUR_MS }))
    const expired = run(queued, { type: 'FAST_FORWARD', deltaMs: 200 * DAY_MS }, { type: 'SET_OFFLINE_MODE', isOffline: false })
    const unit = getActiveUnit(expired)
    expect(unit && getWarrantyStatus(unit, getEffectiveNow(expired, NOW)).tone).toBe('EXPIRED')
    const s = run(expired, { type: 'SYNC_OFFLINE_QUEUE' })
    expect(s.offlineQueue).toEqual([])
    expect(s.tickets).toHaveLength(initial().tickets.length + 1)
    expect(s.tickets[s.tickets.length - 1].capturedAt).toBe(NOW - HOUR_MS)
  })

  it('starts the SLA at sync time (effectiveNow) while keeping capturedAt', () => {
    const queued = run(offline(), defect({ capturedAt: NOW - HOUR_MS }))
    const s = run(queued, { type: 'FAST_FORWARD', deltaMs: DAY_MS }, { type: 'SET_OFFLINE_MODE', isOffline: false }, { type: 'SYNC_OFFLINE_QUEUE' })
    const t = s.tickets[s.tickets.length - 1]
    expect(t.createdAt).toBe(NOW + DAY_MS)
    expect(t.slaDeadlineAt).toBe(NOW + DAY_MS + 14 * DAY_MS)
  })

  it('SYNC with an empty queue returns the same state', () => {
    const s = initial()
    expect(reduce(s, { type: 'SYNC_OFFLINE_QUEUE' }, NOW)).toBe(s)
  })

  it('verifies queued photos at sync time against existing tickets', () => {
    const base = initial()
    const hash = ticket(base, '#GK-2026-0142').beforePhoto.hash64
    const s = run(
      base,
      { type: 'SET_OFFLINE_MODE', isOffline: true },
      defect({ photoFingerprint: { hash64: hash, photoUrl: 'u' } }),
      { type: 'SET_OFFLINE_MODE', isOffline: false },
      { type: 'SYNC_OFFLINE_QUEUE' },
    )
    expect(s.tickets[s.tickets.length - 1].beforePhoto.verification.status).toBe('DUPLICATE_SUSPECTED')
  })
})

describe('SIMULATE_DUPLICATE_REPORT (Requirement 7.4)', () => {
  it('adds a ticket with a 94% match to #GK-2026-0089 on the active unit', () => {
    const s = run(initial(), { type: 'SIMULATE_DUPLICATE_REPORT' })
    const t = s.tickets[s.tickets.length - 1]
    expect(t.sipetrukId).toBe('SPK-2026-JB-04819')
    expect(t.beforePhoto.verification).toEqual({ status: 'DUPLICATE_SUSPECTED', similarityPct: 94, matchedTicketId: '#GK-2026-0089' })
  })

  it('stays at 94% against #GK-2026-0089 when repeated and is deterministic', () => {
    const s = run(initial(), { type: 'SIMULATE_DUPLICATE_REPORT' }, { type: 'SIMULATE_DUPLICATE_REPORT' })
    const [a, b] = s.tickets.slice(-2)
    expect(a.id).not.toBe(b.id)
    expect(b.beforePhoto.verification.similarityPct).toBe(94)
    expect(b.beforePhoto.verification.matchedTicketId).toBe('#GK-2026-0089')
    expect(run(initial(), { type: 'SIMULATE_DUPLICATE_REPORT' })).toEqual(run(initial(), { type: 'SIMULATE_DUPLICATE_REPORT' }))
  })

  it('does nothing when the warranty has expired', () => {
    const s = run(initial(), { type: 'FAST_FORWARD', deltaMs: 200 * DAY_MS })
    expect(reduce(s, { type: 'SIMULATE_DUPLICATE_REPORT' }, NOW)).toBe(s)
  })
})

describe('demo controls (Requirement 9)', () => {
  it('FAST_FORWARD adds positive deltas to clockOffsetMs', () => {
    const s = run(initial(), { type: 'FAST_FORWARD', deltaMs: 7 * DAY_MS }, { type: 'FAST_FORWARD', deltaMs: 30 * DAY_MS })
    expect(s.clockOffsetMs).toBe(37 * DAY_MS)
    const unit = getActiveUnit(s)
    expect(unit && getWarrantyStatus(unit, getEffectiveNow(s, NOW))).toMatchObject({ remainingDays: 37, tone: 'TEAL' })
  })

  it('walks the retention tone TEAL, AMBER, RED, EXPIRED', () => {
    const tones = [0, 45, 70, 74].map((days) => {
      const s = days === 0 ? initial() : run(initial(), { type: 'FAST_FORWARD', deltaMs: days * DAY_MS })
      const unit = getActiveUnit(s)
      return unit && getWarrantyStatus(unit, getEffectiveNow(s, NOW)).tone
    })
    expect(tones).toEqual(['TEAL', 'AMBER', 'RED', 'EXPIRED'])
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_VALUE, '7' as unknown as number])(
    'FAST_FORWARD ignores deltaMs = %s',
    (deltaMs) => {
      const s = initial()
      expect(reduce(s, { type: 'FAST_FORWARD', deltaMs }, NOW)).toBe(s)
    },
  )

  it('SET_ACTIVE_ROLE accepts only the three roles', () => {
    const s = initial()
    expect(run(s, { type: 'SET_ACTIVE_ROLE', role: 'BTN' }).activeRole).toBe('BTN')
    expect(run(s, { type: 'SET_ACTIVE_ROLE', role: 'DEVELOPER' }).activeRole).toBe('DEVELOPER')
    expect(reduce(s, { type: 'SET_ACTIVE_ROLE', role: 'ADMIN' as never }, NOW)).toBe(s)
  })

  it('SELECT_UNIT_BY_SIPETRUK selects known ids (trimmed, case-insensitive) and ignores unknown ones', () => {
    const s = initial()
    expect(run(s, { type: 'SELECT_UNIT_BY_SIPETRUK', sipetrukId: ' spk-2026-jb-04820 ' }).activeSipetrukId).toBe('SPK-2026-JB-04820')
    expect(reduce(s, { type: 'SELECT_UNIT_BY_SIPETRUK', sipetrukId: 'SPK-0000' }, NOW)).toBe(s)
    expect(reduce(s, { type: 'SELECT_UNIT_BY_SIPETRUK', sipetrukId: 5 as never }, NOW)).toBe(s)
  })

  it('submits defects on the newly selected unit', () => {
    const s = run(initial(), { type: 'SELECT_UNIT_BY_SIPETRUK', sipetrukId: 'SPK-2026-JB-04820' }, defect())
    const t = s.tickets[s.tickets.length - 1]
    expect(t.sipetrukId).toBe('SPK-2026-JB-04820')
    expect(t.developerId).toBe('dev-harmoni')
  })

  it('SET_OFFLINE_MODE only accepts booleans', () => {
    const s = initial()
    expect(run(s, { type: 'SET_OFFLINE_MODE', isOffline: true }).isOffline).toBe(true)
    expect(reduce(s, { type: 'SET_OFFLINE_MODE', isOffline: 'yes' as never }, NOW)).toBe(s)
  })

  it('RESET_DEMO restores createInitialState(now) from a dirty state', () => {
    const dirty = run(
      initial(),
      { type: 'FAST_FORWARD', deltaMs: 40 * DAY_MS },
      { type: 'SET_OFFLINE_MODE', isOffline: true },
      defect(),
      { type: 'SET_ACTIVE_ROLE', role: 'BTN' },
      { type: 'SIMULATE_DUPLICATE_REPORT' },
    )
    const later = NOW + 12345
    expect(reduce(dirty, { type: 'RESET_DEMO' }, later)).toEqual(createInitialState(later))
  })

  it('is deterministic: same state, event and now give equal results', () => {
    const e = defect()
    expect(reduce(initial(), e, NOW)).toEqual(reduce(initial(), e, NOW))
  })

  it('does not mutate the input state', () => {
    const s = initial()
    const snapshot = structuredClone(s)
    run(s, defect(), start('#GK-2026-0142'), { type: 'FAST_FORWARD', deltaMs: DAY_MS }, { type: 'BUYER_REJECT_REPAIR', ticketId: '#GK-2026-0138', reason: 'x' })
    expect(s).toEqual(snapshot)
  })

  it('never throws on malformed events or a non-finite now', () => {
    const s = initial()
    const garbage = [undefined, null, 42, 'x', {}, { type: 'NOPE' }, { type: 'SUBMIT_DEFECT' }, { type: 'START_REPAIR' }, { type: 'SUBMIT_REPAIR_PROOF', ticketId: {} }, { type: 'FAST_FORWARD' }]
    for (const e of garbage) expect(() => reduce(s, e as never, NOW)).not.toThrow()
    expect(reduce(s, { type: 'RESET_DEMO' }, Number.NaN)).toBe(s)
  })
})
