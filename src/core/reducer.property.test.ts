import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createInitialState } from './initial.ts'
import { reduce } from './reducer.ts'
import { getDeveloperScorecards, getEffectiveNow, getTicketSlaStatus, getWarrantyStatus } from './selectors.ts'
import { DAY_MS, type AppEvent, type AppState, type Role } from './types.ts'

const KNOWN_IDS = ['#GK-2026-0142', '#GK-2026-0138', '#GK-2026-0119', '#GK-2026-0089', '#GK-2026-0143', '#GK-2026-0144', '#NOPE']
const UNIT_IDS = ['SPK-2026-JB-04819', 'SPK-2026-JB-04820', 'SPK-2026-JB-05102', 'SPK-2026-JB-02250', 'SPK-0000']
const SEED_HASHES = ['51c9bc701e7ea419', 'f38b2ffc80a4df5a', 'e512148239292d22', 'e512148239292d2d', 'fedcba9876543210']

/** capturedAt is generated as an offset from the step's `now` and resolved by `materialize`. */
type EventSpec = AppEvent

const ticketIdArb = fc.constantFrom(...KNOWN_IDS)
const hashArb = fc.oneof(
  { weight: 6, arbitrary: fc.stringMatching(/^[0-9a-f]{16}$/) },
  { weight: 3, arbitrary: fc.constantFrom(...SEED_HASHES) },
  { weight: 1, arbitrary: fc.string({ maxLength: 20 }) },
)
const textArb = fc.oneof(
  fc.constantFrom('Atap bocor deras', 'Pipa mampet', 'Cat mengelupas', '', '   ', 'Retak rambut'),
  fc.string({ maxLength: 30 }),
)
const pctArb = fc.oneof(
  { weight: 8, arbitrary: fc.double({ min: 0, max: 100, noNaN: true }) },
  { weight: 1, arbitrary: fc.constantFrom(0, 100, -0.5, 100.5, Number.NaN, Number.POSITIVE_INFINITY) },
)
const capturedDeltaArb = fc.oneof(
  { weight: 8, arbitrary: fc.integer({ min: -150 * DAY_MS, max: 150 * DAY_MS }) },
  { weight: 1, arbitrary: fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY) },
)
const deltaMsArb = fc.oneof(
  { weight: 6, arbitrary: fc.integer({ min: 1, max: 10 * DAY_MS }) },
  { weight: 2, arbitrary: fc.integer({ min: 10 * DAY_MS, max: 400 * DAY_MS }) },
  { weight: 1, arbitrary: fc.constantFrom(0, -5, Number.NaN, Number.POSITIVE_INFINITY) },
)

const eventArb: fc.Arbitrary<EventSpec> = fc.oneof(
  { weight: 2, arbitrary: fc.constantFrom('BUYER', 'DEVELOPER', 'BTN', 'ADMIN').map((role): EventSpec => ({ type: 'SET_ACTIVE_ROLE', role: role as Role })) },
  { weight: 2, arbitrary: fc.constantFrom(...UNIT_IDS).map((sipetrukId): EventSpec => ({ type: 'SELECT_UNIT_BY_SIPETRUK', sipetrukId })) },
  {
    weight: 6,
    arbitrary: fc
      .record({ category: textArb, description: textArb, room: textArb, x: pctArb, y: pctArb, delta: capturedDeltaArb, hash: hashArb })
      .map((r): EventSpec => ({
        type: 'SUBMIT_DEFECT',
        draft: { category: r.category, description: r.description, room: r.room },
        pin: { xPct: r.x, yPct: r.y },
        capturedAt: r.delta,
        photoFingerprint: { hash64: r.hash, photoUrl: 'blob:p' },
      })),
  },
  { weight: 4, arbitrary: fc.boolean().map((isOffline): EventSpec => ({ type: 'SET_OFFLINE_MODE', isOffline })) },
  { weight: 4, arbitrary: fc.constant<EventSpec>({ type: 'SYNC_OFFLINE_QUEUE' }) },
  {
    weight: 6,
    arbitrary: fc
      .record({ ticketId: ticketIdArb, assigneeName: fc.constantFrom('Pak Budi', '', '  ') })
      .map((r): EventSpec => ({ type: 'START_REPAIR', ticketId: r.ticketId, assigneeName: r.assigneeName, note: 'n' })),
  },
  {
    weight: 6,
    arbitrary: fc
      .record({ ticketId: ticketIdArb, hash: hashArb })
      .map((r): EventSpec => ({ type: 'SUBMIT_REPAIR_PROOF', ticketId: r.ticketId, afterPhotoFingerprint: r.hash, afterPhotoUrl: 'blob:a', repairNote: 'r' })),
  },
  { weight: 5, arbitrary: ticketIdArb.map((ticketId): EventSpec => ({ type: 'BUYER_CONFIRM_RESOLVE', ticketId })) },
  {
    weight: 4,
    arbitrary: fc
      .record({ ticketId: ticketIdArb, reason: fc.constantFrom('Belum tuntas', '') })
      .map((r): EventSpec => ({ type: 'BUYER_REJECT_REPAIR', ticketId: r.ticketId, reason: r.reason })),
  },
  { weight: 4, arbitrary: deltaMsArb.map((deltaMs): EventSpec => ({ type: 'FAST_FORWARD', deltaMs })) },
  { weight: 2, arbitrary: fc.constant<EventSpec>({ type: 'SIMULATE_DUPLICATE_REPORT' }) },
  { weight: 1, arbitrary: fc.constant<EventSpec>({ type: 'RESET_DEMO' }) },
)

const sequenceArb = fc.array(eventArb, { minLength: 15, maxLength: 50 })
const nowArb = fc.integer({ min: 1_700_000_000_000, max: 2_000_000_000_000 })
const runs = { numRuns: 300 }

function materialize(spec: EventSpec, now: number): AppEvent {
  return spec.type === 'SUBMIT_DEFECT' ? { ...spec, capturedAt: now + spec.capturedAt } : spec
}

function isWellFormedDefect(e: Extract<AppEvent, { type: 'SUBMIT_DEFECT' }>): boolean {
  return (
    e.draft.description.trim().length > 0 &&
    Number.isFinite(e.pin.xPct) && e.pin.xPct >= 0 && e.pin.xPct <= 100 &&
    Number.isFinite(e.pin.yPct) && e.pin.yPct >= 0 && e.pin.yPct <= 100 &&
    Number.isFinite(e.capturedAt) &&
    /^[0-9a-fA-F]{16}$/.test(e.photoFingerprint.hash64)
  )
}

const warrantyDeadline = (s: AppState, sipetrukId: string): number => {
  const u = s.units.find((x) => x.sipetrukId === sipetrukId)
  if (!u) throw new Error('unit missing')
  return u.bastSignedAt + u.retentionDays * DAY_MS
}

const stats = { confirmed: 0, rejected: 0, syncedItems: 0, queued: 0, duplicates: 0 }

/** Checks invariants 1 to 8 for one transition. Invariant 9 and 10 are separate properties. */
function checkStep(prev: AppState, event: AppEvent, next: AppState, now: number): void {
  const effectiveNow = getEffectiveNow(next, now)

  // Invariant 1
  for (const unit of next.units) {
    const w = getWarrantyStatus(unit, effectiveNow)
    expect(Number.isInteger(w.remainingDays)).toBe(true)
    expect(w.remainingDays).toBeGreaterThanOrEqual(0)
    expect(w.remainingDays).toBeLessThanOrEqual(unit.retentionDays)
  }

  // Invariants 6 and 7 (all stored reports)
  for (const t of next.tickets) {
    expect(t.capturedAt).toBeLessThanOrEqual(warrantyDeadline(next, t.sipetrukId))
    for (const v of [t.pin.xPct, t.pin.yPct]) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(100)
    }
  }
  for (const q of next.offlineQueue) {
    expect(q.capturedAt).toBeLessThanOrEqual(warrantyDeadline(next, q.sipetrukId))
    for (const v of [q.pin.xPct, q.pin.yPct]) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(100)
    }
  }

  // Invariant 8
  for (const c of getDeveloperScorecards(next, now)) {
    expect(Number.isInteger(c.score)).toBe(true)
    expect(c.score).toBeGreaterThanOrEqual(0)
    expect(c.score).toBeLessThanOrEqual(100)
    if (c.openCriticalCount > 0 || c.activeBreachedCount > 0 || c.duplicateAlertCount > 0) {
      expect(c.retentionReleaseEligible).toBe(false)
    }
  }
  // Same condition computed independently from raw tickets.
  for (const dev of next.developers) {
    const own = next.tickets.filter((t) => t.developerId === dev.id)
    const blocked = own.some(
      (t) =>
        (t.severity === 'CRITICAL' && t.status !== 'RESOLVED') ||
        getTicketSlaStatus(t, effectiveNow) === 'SLA_BREACHED' ||
        t.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED' ||
        t.afterPhoto?.verification.status === 'DUPLICATE_SUSPECTED',
    )
    const card = getDeveloperScorecards(next, now).find((c) => c.developerId === dev.id)
    if (blocked) expect(card?.retentionReleaseEligible).toBe(false)
  }

  // Per-ticket transition invariants
  const prevById = new Map(prev.tickets.map((t) => [t.id, t]))
  for (const t of next.tickets) {
    const p = prevById.get(t.id)
    if (!p) {
      expect(t.status).toBe('OPEN') // new tickets always start OPEN, never RESOLVED (invariant 2)
      expect(t.reopenCount).toBe(0)
      continue
    }
    // Invariant 3
    if (p.status === 'RESOLVED') {
      expect(t.status).toBe('RESOLVED')
      expect(t.resolvedAt).toBe(p.resolvedAt)
    }
    // Invariant 2
    if (t.status === 'RESOLVED' && p.status !== 'RESOLVED') {
      expect(event.type).toBe('BUYER_CONFIRM_RESOLVE')
      expect((event as { ticketId: string }).ticketId).toBe(t.id)
      expect(p.status).toBe('AWAITING_BUYER_CONFIRMATION')
      stats.confirmed++
    }
    if (p.status !== 'RESOLVED' && (event.type === 'START_REPAIR' || event.type === 'SUBMIT_REPAIR_PROOF') && (event as { ticketId: string }).ticketId === t.id) {
      expect(t.status).not.toBe('RESOLVED')
    }
    // Invariant 4
    expect(t.slaDeadlineAt).toBe(p.slaDeadlineAt)
    if (t.reopenCount !== p.reopenCount) {
      expect(event.type).toBe('BUYER_REJECT_REPAIR')
      expect((event as { ticketId: string }).ticketId).toBe(t.id)
      expect(t.reopenCount).toBe(p.reopenCount + 1)
      expect(t.status).toBe('REOPENED')
      stats.rejected++
    }
  }

  // Invariant 5
  if (event.type === 'SUBMIT_DEFECT') {
    const active = prev.units.find((u) => u.sipetrukId === prev.activeSipetrukId)
    const eligible = isWellFormedDefect(event) && active !== undefined && event.capturedAt <= warrantyDeadline(prev, active.sipetrukId)
    if (prev.isOffline) {
      expect(next.tickets).toHaveLength(prev.tickets.length)
      expect(next.offlineQueue).toHaveLength(prev.offlineQueue.length + (eligible ? 1 : 0))
      if (eligible) {
        expect(next.offlineQueue[next.offlineQueue.length - 1].capturedAt).toBe(event.capturedAt)
        stats.queued++
      }
    } else {
      expect(next.offlineQueue).toHaveLength(prev.offlineQueue.length)
      expect(next.tickets).toHaveLength(prev.tickets.length + (eligible ? 1 : 0))
      if (eligible && next.tickets[next.tickets.length - 1].beforePhoto.verification.status === 'DUPLICATE_SUSPECTED') stats.duplicates++
    }
    // Invariant 6, direct form
    if (active && event.capturedAt > warrantyDeadline(prev, active.sipetrukId)) {
      expect(next.tickets).toHaveLength(prev.tickets.length)
      expect(next.offlineQueue).toHaveLength(prev.offlineQueue.length)
    }
  }
  if (event.type === 'SYNC_OFFLINE_QUEUE' && !prev.isOffline) {
    expect(next.offlineQueue).toHaveLength(0)
    expect(next.tickets).toHaveLength(prev.tickets.length + prev.offlineQueue.length)
    const added = next.tickets.slice(prev.tickets.length)
    added.forEach((t, i) => {
      expect(t.capturedAt).toBe(prev.offlineQueue[i].capturedAt)
      expect(t.beforePhoto.capturedAt).toBe(prev.offlineQueue[i].capturedAt)
    })
    stats.syncedItems += added.length
  }
  if (event.type === 'SYNC_OFFLINE_QUEUE' && prev.isOffline) {
    expect(next).toBe(prev)
  }
}

function runSequence(specs: EventSpec[], now: number, onStep?: (prev: AppState, event: AppEvent, next: AppState, now: number) => void): AppState {
  let state = createInitialState(now)
  for (const spec of specs) {
    const event = materialize(spec, now)
    const prev = state
    state = reduce(prev, event, now)
    if (event.type === 'RESET_DEMO') {
      // Invariant 9 holds at every reset inside a sequence.
      expect(state).toEqual(createInitialState(now))
      continue
    }
    onStep?.(prev, event, state, now)
  }
  return state
}

describe('property: random event sequences of 15 to 50 events (tech.md invariants)', () => {
  it('invariants 1 to 8 hold after every step, and invariant 10 (no throw) holds for the whole sequence', () => {
    fc.assert(
      fc.property(nowArb, sequenceArb, (now, specs) => {
        expect(specs.length).toBeGreaterThanOrEqual(15)
        expect(specs.length).toBeLessThanOrEqual(50)
        expect(() => runSequence(specs, now, checkStep)).not.toThrow()
      }),
      runs,
    )
  }, 60_000)

  it('actually exercises confirm, reject, queue, sync and duplicate paths (non-vacuous)', () => {
    expect(stats.confirmed).toBeGreaterThan(0)
    expect(stats.rejected).toBeGreaterThan(0)
    expect(stats.queued).toBeGreaterThan(0)
    expect(stats.syncedItems).toBeGreaterThan(0)
    expect(stats.duplicates).toBeGreaterThan(0)
  })

  it('invariant 9: RESET_DEMO from any reachable state deep-equals createInitialState(now)', () => {
    fc.assert(
      fc.property(nowArb, sequenceArb, nowArb, (now, specs, resetNow) => {
        const dirty = runSequence(specs, now)
        expect(reduce(dirty, { type: 'RESET_DEMO' }, resetNow)).toEqual(createInitialState(resetNow))
      }),
      runs,
    )
  })

  it('invariant 1 survives huge clock jumps (months and years ahead)', () => {
    fc.assert(
      fc.property(nowArb, fc.array(fc.integer({ min: 1, max: 3000 * DAY_MS }), { minLength: 15, maxLength: 50 }), (now, deltas) => {
        let s = createInitialState(now)
        for (const deltaMs of deltas) {
          s = reduce(s, { type: 'FAST_FORWARD', deltaMs }, now)
          for (const u of s.units) {
            const w = getWarrantyStatus(u, getEffectiveNow(s, now))
            expect(Number.isInteger(w.remainingDays)).toBe(true)
            expect(w.remainingDays).toBeGreaterThanOrEqual(0)
            expect(w.remainingDays).toBeLessThanOrEqual(u.retentionDays)
          }
        }
      }),
      runs,
    )
  })

  it('invariant 10: reduce never throws for arbitrary garbage events, states and now', () => {
    fc.assert(
      fc.property(fc.array(fc.anything(), { minLength: 15, maxLength: 50 }), fc.oneof(nowArb, fc.constant(Number.NaN)), (events, now) => {
        let s = createInitialState(1_800_000_000_000)
        for (const e of events) s = reduce(s, e as AppEvent, now)
        expect(s).toBeDefined()
      }),
      runs,
    )
  })

  it('is deterministic: replaying a sequence yields an equal state', () => {
    fc.assert(
      fc.property(nowArb, sequenceArb, (now, specs) => {
        expect(runSequence(specs, now)).toEqual(runSequence(specs, now))
      }),
      { numRuns: 100 },
    )
  }, 60_000)
})
