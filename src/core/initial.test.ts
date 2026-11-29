import { describe, expect, it } from 'vitest'
import {
  ACTIVE_SIPETRUK_ID,
  REFERENCE_HASH,
  REFERENCE_TICKET_ID,
  SIMULATED_DUPLICATE_HASH,
  createInitialState,
} from './initial.ts'
import { getDeveloperScorecards, getTicketSlaStatus, getWarrantyStatus } from './selectors.ts'
import { DAY_MS } from './types.ts'
import { classifyDefectDraft, hammingDistance, similarityPct } from './verification.ts'

const NOW = 1_800_000_000_000

describe('createInitialState (Requirement 2)', () => {
  const state = createInitialState(NOW)
  const byId = (id: string) => state.tickets.find((t) => t.id === id)

  it('starts as buyer, online, with zero clock offset and empty queue', () => {
    expect(state.activeRole).toBe('BUYER')
    expect(state.isOffline).toBe(false)
    expect(state.clockOffsetMs).toBe(0)
    expect(state.offlineQueue).toEqual([])
  })

  it('creates the active unit with exactly 74 of 100 days remaining', () => {
    const unit = state.units.find((u) => u.sipetrukId === ACTIVE_SIPETRUK_ID)
    expect(state.activeSipetrukId).toBe('SPK-2026-JB-04819')
    expect(unit?.retentionDays).toBe(100)
    expect(unit?.bastSignedAt).toBe(NOW - 26 * DAY_MS)
    expect(unit && getWarrantyStatus(unit, NOW).remainingDays).toBe(74)
    expect(unit && getWarrantyStatus(unit, NOW).tone).toBe('TEAL')
  })

  it('seeds #GK-2026-0142 as CRITICAL, OPEN, pinned and VERIFIED_ORIGINAL', () => {
    const t = byId('#GK-2026-0142')
    expect(t?.severity).toBe('CRITICAL')
    expect(t?.status).toBe('OPEN')
    expect(t?.sipetrukId).toBe(ACTIVE_SIPETRUK_ID)
    expect(t?.pin.xPct).toBeGreaterThanOrEqual(0)
    expect(t?.beforePhoto.verification.status).toBe('VERIFIED_ORIGINAL')
  })

  it('seeds #GK-2026-0138 as MAJOR awaiting buyer confirmation with before and after photos', () => {
    const t = byId('#GK-2026-0138')
    expect(t?.severity).toBe('MAJOR')
    expect(t?.status).toBe('AWAITING_BUYER_CONFIRMATION')
    expect(t?.beforePhoto.hash64).toHaveLength(16)
    expect(t?.afterPhoto?.hash64).toHaveLength(16)
    expect(t?.resolvedAt).toBeNull()
  })

  it('seeds #GK-2026-0119 as MINOR resolved on time', () => {
    const t = byId('#GK-2026-0119')
    expect(t?.severity).toBe('MINOR')
    expect(t?.status).toBe('RESOLVED')
    expect(t && getTicketSlaStatus(t, NOW)).toBe('RESOLVED_ON_TIME')
  })

  it('seeds reference ticket #GK-2026-0089 on a neighboring unit, 4 bits from the simulated preset', () => {
    const t = byId(REFERENCE_TICKET_ID)
    expect(t).toBeDefined()
    expect(t?.sipetrukId).not.toBe(ACTIVE_SIPETRUK_ID)
    expect(t?.beforePhoto.hash64).toBe(REFERENCE_HASH)
    expect(hammingDistance(REFERENCE_HASH, SIMULATED_DUPLICATE_HASH)).toBe(4)
    expect(similarityPct(REFERENCE_HASH, SIMULATED_DUPLICATE_HASH)).toBe(94)
  })

  it('seeds 4 developers whose scorecards span all three risk tiers', () => {
    expect(state.developers).toHaveLength(4)
    const cards = getDeveloperScorecards(state, NOW)
    const tiers = new Set(cards.map((c) => c.riskCategory))
    expect(tiers).toEqual(new Set(['HIJAU', 'PANTAU', 'RISIKO_TINGGI']))
  })

  it('has consistent seed tickets: unique ids, valid units, severity matches classifier, no false duplicate flags', () => {
    const ids = state.tickets.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const t of state.tickets) {
      expect(state.units.some((u) => u.sipetrukId === t.sipetrukId)).toBe(true)
      expect(state.developers.some((d) => d.id === t.developerId)).toBe(true)
      expect(classifyDefectDraft(t.category, t.description, t.room)).toBe(t.severity)
      expect(t.beforePhoto.verification.status).toBe('VERIFIED_ORIGINAL')
      expect(t.afterPhoto === null || t.afterPhoto.verification.status === 'VERIFIED_ORIGINAL').toBe(true)
      expect(t.slaDeadlineAt - t.createdAt).toBe(t.slaDurationMs)
    }
    for (const id of ids) expect(id).toMatch(/^#GK-2026-\d{4}$/)
    expect(ids.every((id) => Number(id.slice(-4)) < state.nextTicketSeq)).toBe(true)
  })

  it('contains no em dash anywhere in the seed', () => {
    expect(JSON.stringify(state)).not.toContain('\u2014')
  })

  it('is deterministic for the same now and relative to now', () => {
    expect(createInitialState(NOW)).toEqual(createInitialState(NOW))
    const shifted = createInitialState(NOW + 5 * DAY_MS)
    expect(shifted.units[0].bastSignedAt).toBe(NOW + 5 * DAY_MS - 26 * DAY_MS)
  })
})
