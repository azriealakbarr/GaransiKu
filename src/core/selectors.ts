import {
  DAY_MS,
  type AppState,
  type DefectTicket,
  type DeveloperScorecard,
  type EarlyWarning,
  type RiskCategory,
  type SlaStatus,
  type UnitPassport,
  type WarrantyStatus,
  type WarrantyTone,
} from './types.ts'

export function getEffectiveNow(state: AppState, now: number): number {
  return now + state.clockOffsetMs
}

export function getActiveUnit(state: AppState): UnitPassport | undefined {
  return state.units.find((u) => u.sipetrukId === state.activeSipetrukId)
}

export function getWarrantyDeadline(unit: UnitPassport): number {
  return unit.bastSignedAt + unit.retentionDays * DAY_MS
}

function toneFor(remainingDays: number): WarrantyTone {
  if (remainingDays >= 30) return 'TEAL'
  if (remainingDays >= 7) return 'AMBER'
  if (remainingDays >= 1) return 'RED'
  return 'EXPIRED'
}

export function getWarrantyStatus(unit: UnitPassport, effectiveNow: number): WarrantyStatus {
  const deadlineAt = getWarrantyDeadline(unit)
  const raw = Math.ceil((deadlineAt - effectiveNow) / DAY_MS)
  const remainingDays = Number.isNaN(raw) ? 0 : Math.min(unit.retentionDays, Math.max(0, raw))
  return { deadlineAt, retentionDays: unit.retentionDays, remainingDays, tone: toneFor(remainingDays) }
}

export function getTicketSlaStatus(ticket: DefectTicket, effectiveNow: number): SlaStatus {
  if (ticket.status === 'RESOLVED') {
    return ticket.resolvedAt !== null && ticket.resolvedAt <= ticket.slaDeadlineAt
      ? 'RESOLVED_ON_TIME'
      : 'RESOLVED_LATE'
  }
  if (effectiveNow > ticket.slaDeadlineAt) return 'SLA_BREACHED'
  if (ticket.slaDeadlineAt - effectiveNow <= 0.25 * ticket.slaDurationMs) return 'APPROACHING_SLA'
  return 'ON_TRACK'
}

export function hasDuplicateFlag(ticket: DefectTicket): boolean {
  return (
    ticket.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED' ||
    ticket.afterPhoto?.verification.status === 'DUPLICATE_SUSPECTED'
  )
}

function riskFor(score: number, openCritical: number, duplicates: number): RiskCategory {
  if (score < 60 || openCritical >= 2 || duplicates >= 1) return 'RISIKO_TINGGI'
  if (score >= 80 && openCritical === 0 && duplicates === 0) return 'HIJAU'
  return 'PANTAU'
}

export function getDeveloperScorecards(state: AppState, now: number): DeveloperScorecard[] {
  const effectiveNow = getEffectiveNow(state, now)
  return state.developers.map((dev) => {
    const own = state.tickets.filter((t) => t.developerId === dev.id)
    let breachedTicketCount = 0
    let activeBreachedCount = 0
    let openCriticalCount = 0
    let duplicateAlertCount = 0
    let totalReopenCount = 0
    for (const t of own) {
      const sla = getTicketSlaStatus(t, effectiveNow)
      if (sla === 'SLA_BREACHED') {
        breachedTicketCount++
        activeBreachedCount++
      } else if (sla === 'RESOLVED_LATE') {
        breachedTicketCount++
      }
      if (t.severity === 'CRITICAL' && t.status !== 'RESOLVED') openCriticalCount++
      if (hasDuplicateFlag(t)) duplicateAlertCount++
      totalReopenCount += t.reopenCount
    }
    const score = Math.min(
      100,
      Math.max(
        0,
        Math.round(
          100 -
            breachedTicketCount * 15 -
            openCriticalCount * 10 -
            duplicateAlertCount * 12 -
            totalReopenCount * 5,
        ),
      ),
    )
    return {
      developerId: dev.id,
      developerName: dev.name,
      kanwil: dev.kanwil,
      ticketCount: own.length,
      breachedTicketCount,
      activeBreachedCount,
      openCriticalCount,
      duplicateAlertCount,
      totalReopenCount,
      score,
      riskCategory: riskFor(score, openCriticalCount, duplicateAlertCount),
      retentionReleaseEligible:
        openCriticalCount === 0 && activeBreachedCount === 0 && duplicateAlertCount === 0,
    }
  })
}

export function getBtnEarlyWarnings(state: AppState, now: number): EarlyWarning[] {
  const effectiveNow = getEffectiveNow(state, now)
  const warnings: EarlyWarning[] = []
  for (const t of state.tickets) {
    if (hasDuplicateFlag(t)) {
      const v =
        t.beforePhoto.verification.status === 'DUPLICATE_SUSPECTED'
          ? t.beforePhoto.verification
          : t.afterPhoto?.verification
      warnings.push({
        id: `DUPLICATE_PHOTO:${t.id}`,
        kind: 'DUPLICATE_PHOTO',
        developerId: t.developerId,
        ticketId: t.id,
        message: `Terindikasi Kemiripan ${v?.similarityPct ?? 0}% dengan tiket ${v?.matchedTicketId ?? '-'} (${t.id})`,
      })
    }
    if (getTicketSlaStatus(t, effectiveNow) === 'SLA_BREACHED') {
      warnings.push({
        id: `SLA_BREACHED:${t.id}`,
        kind: 'SLA_BREACHED',
        developerId: t.developerId,
        ticketId: t.id,
        message: `Melewati Batas SLA: ${t.title} (${t.id})`,
      })
    }
  }
  for (const c of getDeveloperScorecards(state, now)) {
    if (c.openCriticalCount >= 2) {
      warnings.push({
        id: `CRITICAL_SPIKE:${c.developerId}`,
        kind: 'CRITICAL_SPIKE',
        developerId: c.developerId,
        ticketId: null,
        message: `${c.openCriticalCount} tiket kritis belum selesai pada ${c.developerName}`,
      })
    }
  }
  return warnings
}
