import { describe, expect, it } from 'vitest'
import { createInitialState } from './initial.ts'
import {
  getBtnEarlyWarnings,
  getDeveloperScorecards,
  getEffectiveNow,
  getTicketSlaStatus,
  getWarrantyStatus,
} from './selectors.ts'
import { DAY_MS, type AppState, type DefectTicket, type UnitPassport } from './types.ts'

const NOW = 1_800_000_000_000

const unit = (retentionDays: number, bastSignedAt: number): UnitPassport => ({
  sipetrukId: 'U',
  projectName: 'P',
  address: 'A',
  unitType: '36/60',
  developerId: 'd',
  retentionDays,
  bastSignedAt,
})

describe('getEffectiveNow (Requirement 1.4)', () => {
  it('adds clockOffsetMs to now', () => {
    const s = { ...createInitialState(NOW), clockOffsetMs: 7 * DAY_MS }
    expect(getEffectiveNow(s, NOW)).toBe(NOW + 7 * DAY_MS)
  })
})

describe('getWarrantyStatus (Requirement 3)', () => {
  const u = unit(100, NOW - 26 * DAY_MS)
  const at = (remaining: number) => getWarrantyStatus(u, NOW - 26 * DAY_MS + (100 - remaining) * DAY_MS)

  it('returns 74 days and TEAL at load time', () => {
    const w = getWarrantyStatus(u, NOW)
    expect(w.remainingDays).toBe(74)
    expect(w.tone).toBe('TEAL')
    expect(w.deadlineAt).toBe(NOW + 74 * DAY_MS)
  })

  it.each([
    [100, 'TEAL'],
    [30, 'TEAL'],
    [29, 'AMBER'],
    [7, 'AMBER'],
    [6, 'RED'],
    [1, 'RED'],
    [0, 'EXPIRED'],
  ] as const)('maps %i remaining days to %s', (days, tone) => {
    const w = at(days)
    expect(w.remainingDays).toBe(days)
    expect(w.tone).toBe(tone)
  })

  it('rounds partial days up and treats a fraction of a day as 1 day (RED)', () => {
    const w = getWarrantyStatus(u, u.bastSignedAt + 100 * DAY_MS - 1)
    expect(w.remainingDays).toBe(1)
    expect(w.tone).toBe('RED')
  })

  it('clamps to 0..retentionDays for extreme times', () => {
    expect(getWarrantyStatus(u, NOW + 10_000 * DAY_MS).remainingDays).toBe(0)
    expect(getWarrantyStatus(u, NOW + 10_000 * DAY_MS).tone).toBe('EXPIRED')
    expect(getWarrantyStatus(u, NOW - 10_000 * DAY_MS).remainingDays).toBe(100)
    expect(getWarrantyStatus(u, Number.NaN).remainingDays).toBe(0)
  })
})

describe('getTicketSlaStatus (Requirement 4.6 to 4.9)', () => {
  const base = createInitialState(NOW).tickets.find((t) => t.id === '#GK-2026-0142') as DefectTicket
  const open: DefectTicket = {
    ...base,
    status: 'OPEN',
    createdAt: 0,
    slaDurationMs: 4 * DAY_MS,
    slaDeadlineAt: 4 * DAY_MS,
    resolvedAt: null,
  }

  it('is ON_TRACK well before the deadline', () => {
    expect(getTicketSlaStatus(open, 0)).toBe('ON_TRACK')
    expect(getTicketSlaStatus(open, 2 * DAY_MS)).toBe('ON_TRACK')
  })

  it('is APPROACHING_SLA when 25% or less of the duration remains', () => {
    expect(getTicketSlaStatus(open, 3 * DAY_MS - 1)).toBe('ON_TRACK')
    expect(getTicketSlaStatus(open, 3 * DAY_MS)).toBe('APPROACHING_SLA')
    expect(getTicketSlaStatus(open, 4 * DAY_MS)).toBe('APPROACHING_SLA')
  })

  it('is SLA_BREACHED strictly after the deadline for every unresolved status', () => {
    expect(getTicketSlaStatus(open, 4 * DAY_MS + 1)).toBe('SLA_BREACHED')
    for (const status of ['IN_PROGRESS', 'AWAITING_BUYER_CONFIRMATION', 'REOPENED'] as const) {
      expect(getTicketSlaStatus({ ...open, status }, 5 * DAY_MS)).toBe('SLA_BREACHED')
    }
  })

  it('is RESOLVED_ON_TIME or RESOLVED_LATE depending on resolvedAt, regardless of effectiveNow', () => {
    expect(getTicketSlaStatus({ ...open, status: 'RESOLVED', resolvedAt: 4 * DAY_MS }, 99 * DAY_MS)).toBe('RESOLVED_ON_TIME')
    expect(getTicketSlaStatus({ ...open, status: 'RESOLVED', resolvedAt: 4 * DAY_MS + 1 }, 0)).toBe('RESOLVED_LATE')
  })

  it('changes with the simulated clock without any stored status', () => {
    const s = createInitialState(NOW)
    const t = s.tickets.find((x) => x.id === '#GK-2026-0142') as DefectTicket
    expect(getTicketSlaStatus(t, getEffectiveNow(s, NOW))).toBe('ON_TRACK')
    expect(getTicketSlaStatus(t, getEffectiveNow({ ...s, clockOffsetMs: 7 * DAY_MS }, NOW))).toBe('SLA_BREACHED')
    expect('slaStatus' in t).toBe(false)
  })
})

describe('getDeveloperScorecards (Requirement 8)', () => {
  const withTickets = (tickets: DefectTicket[]): AppState => ({
    ...createInitialState(NOW),
    developers: [{ id: 'dev-x', name: 'X', kanwil: 'K' }],
    tickets,
  })
  const tpl = createInitialState(NOW).tickets.find((t) => t.id === '#GK-2026-0142') as DefectTicket
  const mk = (over: Partial<DefectTicket>): DefectTicket => ({
    ...tpl,
    developerId: 'dev-x',
    severity: 'MINOR',
    status: 'OPEN',
    createdAt: NOW,
    slaDurationMs: 14 * DAY_MS,
    slaDeadlineAt: NOW + 14 * DAY_MS,
    resolvedAt: null,
    reopenCount: 0,
    ...over,
  })
  const card = (tickets: DefectTicket[], now = NOW) => getDeveloperScorecards(withTickets(tickets), now)[0]

  it('scores 100, HIJAU and eligible with no problems', () => {
    expect(card([])).toMatchObject({ score: 100, riskCategory: 'HIJAU', retentionReleaseEligible: true })
  })

  it('applies the penalty formula', () => {
    const c = card([
      mk({ id: '1', severity: 'CRITICAL', slaDeadlineAt: NOW - 1, reopenCount: 2 }),
    ])
    // breached 1 (15) + open critical 1 (10) + reopen 2 (10) = 35
    expect(c.score).toBe(65)
    expect(c.breachedTicketCount).toBe(1)
    expect(c.activeBreachedCount).toBe(1)
    expect(c.openCriticalCount).toBe(1)
    expect(c.totalReopenCount).toBe(2)
  })

  it('clamps the score at 0', () => {
    const many = Array.from({ length: 10 }, (_, i) => mk({ id: String(i), slaDeadlineAt: NOW - 1 }))
    expect(card(many).score).toBe(0)
    expect(card(many).riskCategory).toBe('RISIKO_TINGGI')
  })

  it('RISIKO_TINGGI for 2 open critical tickets even with high score', () => {
    const c = card([mk({ id: '1', severity: 'CRITICAL' }), mk({ id: '2', severity: 'CRITICAL' })])
    expect(c.score).toBe(80)
    expect(c.riskCategory).toBe('RISIKO_TINGGI')
    expect(c.retentionReleaseEligible).toBe(false)
  })

  it('PANTAU for one open critical ticket (score 90 but not HIJAU)', () => {
    const c = card([mk({ id: '1', severity: 'CRITICAL' })])
    expect(c.score).toBe(90)
    expect(c.riskCategory).toBe('PANTAU')
    expect(c.retentionReleaseEligible).toBe(false)
  })

  it('PANTAU for a score between 60 and 79 without critical or duplicates', () => {
    const c = card([mk({ id: '1', slaDeadlineAt: NOW - 1 }), mk({ id: '2', slaDeadlineAt: NOW - 1 })])
    expect(c.score).toBe(70)
    expect(c.riskCategory).toBe('PANTAU')
  })

  it('RISIKO_TINGGI and ineligible for one duplicate alert', () => {
    const dup = mk({
      id: '1',
      beforePhoto: {
        ...tpl.beforePhoto,
        verification: { status: 'DUPLICATE_SUSPECTED', similarityPct: 94, matchedTicketId: '#GK-2026-0089' },
      },
    })
    const c = card([dup])
    expect(c.score).toBe(88)
    expect(c.duplicateAlertCount).toBe(1)
    expect(c.riskCategory).toBe('RISIKO_TINGGI')
    expect(c.retentionReleaseEligible).toBe(false)
  })

  it('ineligible with an active SLA breach, but a resolved late ticket only costs score', () => {
    expect(card([mk({ id: '1', slaDeadlineAt: NOW - 1 })]).retentionReleaseEligible).toBe(false)
    const late = card([mk({ id: '1', status: 'RESOLVED', resolvedAt: NOW, slaDeadlineAt: NOW - 1 })])
    expect(late.breachedTicketCount).toBe(1)
    expect(late.activeBreachedCount).toBe(0)
    expect(late.retentionReleaseEligible).toBe(true)
    expect(late.score).toBe(85)
  })

  it('recomputes SLA breaches when time advances', () => {
    const s = createInitialState(NOW)
    const before = getDeveloperScorecards(s, NOW).find((c) => c.developerId === 'dev-tirta')
    const after = getDeveloperScorecards({ ...s, clockOffsetMs: 60 * DAY_MS }, NOW).find((c) => c.developerId === 'dev-tirta')
    expect(before?.retentionReleaseEligible).toBe(true)
    expect(after?.retentionReleaseEligible).toBe(false)
  })
})

describe('getBtnEarlyWarnings (Requirement 8.6)', () => {
  it('lists SLA breaches and critical spikes from the seed, no duplicates yet', () => {
    const w = getBtnEarlyWarnings(createInitialState(NOW), NOW)
    expect(w.some((x) => x.kind === 'SLA_BREACHED' && x.ticketId === '#GK-2026-0131')).toBe(true)
    expect(w.some((x) => x.kind === 'CRITICAL_SPIKE' && x.developerId === 'dev-nusantara')).toBe(true)
    expect(w.some((x) => x.kind === 'DUPLICATE_PHOTO')).toBe(false)
    expect(new Set(w.map((x) => x.id)).size).toBe(w.length)
    expect(JSON.stringify(w)).not.toContain('\u2014')
  })
})
