import {
  REFERENCE_HASH,
  REFERENCE_TICKET_ID,
  SIMULATED_DUPLICATE_HASH,
  SIMULATED_DUPLICATE_URL,
  createInitialState,
} from './initial.ts'
import { getEffectiveNow, getWarrantyDeadline } from './selectors.ts'
import {
  SLA_DURATION_MS,
  type AppEvent,
  type AppState,
  type DefectDraft,
  type DefectTicket,
  type ExistingPhoto,
  type FloorplanPin,
  type PhotoEvidence,
  type PhotoFingerprint,
  type PhotoVerification,
  type QueuedDefectReport,
  type Role,
  type UnitPassport,
} from './types.ts'
import { classifyDefectDraft, isValidHash64, verifyPhotoFingerprint } from './verification.ts'

const ROLES: readonly Role[] = ['BUYER', 'DEVELOPER', 'BTN']

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isValidPin(pin: unknown): pin is FloorplanPin {
  if (typeof pin !== 'object' || pin === null) return false
  const { xPct, yPct } = pin as Record<string, unknown>
  return isFiniteNumber(xPct) && isFiniteNumber(yPct) && xPct >= 0 && xPct <= 100 && yPct >= 0 && yPct <= 100
}

function isValidDraft(draft: unknown): draft is DefectDraft {
  if (typeof draft !== 'object' || draft === null) return false
  const d = draft as Record<string, unknown>
  return (
    typeof d.category === 'string' &&
    typeof d.room === 'string' &&
    isNonEmpty(d.description) &&
    (d.title === undefined || typeof d.title === 'string')
  )
}

function isValidPhoto(photo: unknown): photo is PhotoFingerprint {
  if (typeof photo !== 'object' || photo === null) return false
  const p = photo as Record<string, unknown>
  return isValidHash64(p.hash64) && typeof p.photoUrl === 'string'
}

function allPhotos(state: AppState, excludeTicketId?: string): ExistingPhoto[] {
  const photos: ExistingPhoto[] = []
  for (const t of state.tickets) {
    if (t.id === excludeTicketId) continue
    photos.push({ ticketId: t.id, hash64: t.beforePhoto.hash64 })
    if (t.afterPhoto) photos.push({ ticketId: t.id, hash64: t.afterPhoto.hash64 })
  }
  return photos
}

function findUnit(state: AppState, sipetrukId: string): UnitPassport | undefined {
  return state.units.find((u) => u.sipetrukId === sipetrukId)
}

function replaceTicket(state: AppState, ticket: DefectTicket): AppState {
  return { ...state, tickets: state.tickets.map((t) => (t.id === ticket.id ? ticket : t)) }
}

function makeTicketId(seq: number): string {
  return `#GK-2026-${String(seq).padStart(4, '0')}`
}

interface NewTicketInput {
  sipetrukId: string
  developerId: string
  draft: DefectDraft
  pin: FloorplanPin
  capturedAt: number
  photo: PhotoFingerprint
  verification: PhotoVerification
}

function appendTicket(state: AppState, input: NewTicketInput, effectiveNow: number): AppState {
  let seq = state.nextTicketSeq
  while (state.tickets.some((t) => t.id === makeTicketId(seq))) seq++
  const { draft } = input
  const severity = classifyDefectDraft(draft.category, draft.description, draft.room)
  const slaDurationMs = SLA_DURATION_MS[severity]
  const title = isNonEmpty(draft.title) ? draft.title.trim() : draft.description.trim().slice(0, 60)
  const ticket: DefectTicket = {
    id: makeTicketId(seq),
    sipetrukId: input.sipetrukId,
    developerId: input.developerId,
    category: draft.category,
    title,
    description: draft.description.trim(),
    room: draft.room,
    severity,
    status: 'OPEN',
    pin: { xPct: input.pin.xPct, yPct: input.pin.yPct },
    createdAt: effectiveNow,
    capturedAt: input.capturedAt,
    slaDurationMs,
    slaDeadlineAt: effectiveNow + slaDurationMs,
    resolvedAt: null,
    reopenCount: 0,
    beforePhoto: {
      hash64: input.photo.hash64,
      photoUrl: input.photo.photoUrl,
      capturedAt: input.capturedAt,
      verification: input.verification,
    },
    afterPhoto: null,
    assigneeName: null,
    repairNote: null,
    rejectReason: null,
  }
  return { ...state, tickets: [...state.tickets, ticket], nextTicketSeq: seq + 1 }
}

function submitDefect(state: AppState, event: Extract<AppEvent, { type: 'SUBMIT_DEFECT' }>, effectiveNow: number): AppState {
  if (
    !isValidDraft(event.draft) ||
    !isValidPin(event.pin) ||
    !isFiniteNumber(event.capturedAt) ||
    !isValidPhoto(event.photoFingerprint)
  ) {
    return state
  }
  const unit = findUnit(state, state.activeSipetrukId)
  if (!unit) return state
  // Warranty eligibility uses the capture time, never the sync or submit time.
  if (event.capturedAt > getWarrantyDeadline(unit)) return state

  if (state.isOffline) {
    const item: QueuedDefectReport = {
      queueId: `Q-${state.nextQueueSeq}`,
      sipetrukId: unit.sipetrukId,
      draft: { ...event.draft },
      pin: { xPct: event.pin.xPct, yPct: event.pin.yPct },
      capturedAt: event.capturedAt,
      photo: { hash64: event.photoFingerprint.hash64, photoUrl: event.photoFingerprint.photoUrl },
      queuedAt: effectiveNow,
    }
    return { ...state, offlineQueue: [...state.offlineQueue, item], nextQueueSeq: state.nextQueueSeq + 1 }
  }

  return appendTicket(
    state,
    {
      sipetrukId: unit.sipetrukId,
      developerId: unit.developerId,
      draft: event.draft,
      pin: event.pin,
      capturedAt: event.capturedAt,
      photo: event.photoFingerprint,
      verification: verifyPhotoFingerprint(event.photoFingerprint, allPhotos(state)),
    },
    effectiveNow,
  )
}

function syncOfflineQueue(state: AppState, effectiveNow: number): AppState {
  if (state.isOffline || state.offlineQueue.length === 0) return state
  let next: AppState = { ...state, offlineQueue: [] }
  for (const item of state.offlineQueue) {
    const unit = findUnit(next, item.sipetrukId)
    if (!unit) continue
    // Validate against the original capture time, never the sync time.
    if (item.capturedAt > getWarrantyDeadline(unit)) continue
    next = appendTicket(
      next,
      {
        sipetrukId: unit.sipetrukId,
        developerId: unit.developerId,
        draft: item.draft,
        pin: item.pin,
        capturedAt: item.capturedAt,
        photo: item.photo,
        verification: verifyPhotoFingerprint(item.photo, allPhotos(next)),
      },
      effectiveNow,
    )
  }
  return next
}

function simulateDuplicate(state: AppState, effectiveNow: number): AppState {
  const unit = findUnit(state, state.activeSipetrukId)
  if (!unit) return state
  if (effectiveNow > getWarrantyDeadline(unit)) return state
  const photo: PhotoFingerprint = { hash64: SIMULATED_DUPLICATE_HASH, photoUrl: SIMULATED_DUPLICATE_URL }
  return appendTicket(
    state,
    {
      sipetrukId: unit.sipetrukId,
      developerId: unit.developerId,
      draft: {
        category: 'Finishing',
        title: 'Cat Dinding Mengelupas (Simulasi Foto Duplikat)',
        description: 'Cat dinding mengelupas di ruang tamu.',
        room: 'Ruang Tamu',
      },
      pin: { xPct: 30, yPct: 70 },
      capturedAt: effectiveNow,
      photo,
      // Compared only to the reference ticket so the result is always 94%.
      verification: verifyPhotoFingerprint(photo, [{ ticketId: REFERENCE_TICKET_ID, hash64: REFERENCE_HASH }]),
    },
    effectiveNow,
  )
}

function findTicket(state: AppState, ticketId: unknown): DefectTicket | undefined {
  if (typeof ticketId !== 'string') return undefined
  return state.tickets.find((t) => t.id === ticketId)
}

function apply(state: AppState, event: AppEvent, now: number): AppState {
  const effectiveNow = getEffectiveNow(state, now)
  switch (event.type) {
    case 'SET_ACTIVE_ROLE':
      return ROLES.includes(event.role) && event.role !== state.activeRole
        ? { ...state, activeRole: event.role }
        : state

    case 'SELECT_UNIT_BY_SIPETRUK': {
      if (typeof event.sipetrukId !== 'string') return state
      const wanted = event.sipetrukId.trim().toUpperCase()
      const unit = state.units.find((u) => u.sipetrukId.toUpperCase() === wanted)
      return unit && unit.sipetrukId !== state.activeSipetrukId
        ? { ...state, activeSipetrukId: unit.sipetrukId }
        : state
    }

    case 'SUBMIT_DEFECT':
      return submitDefect(state, event, effectiveNow)

    case 'SET_OFFLINE_MODE':
      return typeof event.isOffline === 'boolean' && event.isOffline !== state.isOffline
        ? { ...state, isOffline: event.isOffline }
        : state

    case 'SYNC_OFFLINE_QUEUE':
      return syncOfflineQueue(state, effectiveNow)

    case 'START_REPAIR': {
      const t = findTicket(state, event.ticketId)
      if (!t || (t.status !== 'OPEN' && t.status !== 'REOPENED')) return state
      if (!isNonEmpty(event.assigneeName)) return state
      return replaceTicket(state, {
        ...t,
        status: 'IN_PROGRESS',
        assigneeName: event.assigneeName.trim(),
        repairNote: typeof event.note === 'string' ? event.note : t.repairNote,
      })
    }

    case 'SUBMIT_REPAIR_PROOF': {
      const t = findTicket(state, event.ticketId)
      if (!t || t.status !== 'IN_PROGRESS') return state
      if (!isValidHash64(event.afterPhotoFingerprint) || typeof event.afterPhotoUrl !== 'string' || event.afterPhotoUrl.length === 0) {
        return state
      }
      const after: PhotoEvidence = {
        hash64: event.afterPhotoFingerprint,
        photoUrl: event.afterPhotoUrl,
        capturedAt: effectiveNow,
        verification: verifyPhotoFingerprint({ hash64: event.afterPhotoFingerprint }, allPhotos(state, t.id)),
      }
      return replaceTicket(state, {
        ...t,
        status: 'AWAITING_BUYER_CONFIRMATION',
        afterPhoto: after,
        repairNote: typeof event.repairNote === 'string' ? event.repairNote : t.repairNote,
        rejectReason: null,
      })
    }

    case 'BUYER_CONFIRM_RESOLVE': {
      const t = findTicket(state, event.ticketId)
      if (!t || t.status !== 'AWAITING_BUYER_CONFIRMATION') return state
      return replaceTicket(state, { ...t, status: 'RESOLVED', resolvedAt: effectiveNow })
    }

    case 'BUYER_REJECT_REPAIR': {
      const t = findTicket(state, event.ticketId)
      if (!t || t.status !== 'AWAITING_BUYER_CONFIRMATION') return state
      if (!isNonEmpty(event.reason)) return state
      return replaceTicket(state, {
        ...t,
        status: 'REOPENED',
        reopenCount: t.reopenCount + 1,
        rejectReason: event.reason.trim(),
        afterPhoto: null,
      })
    }

    case 'FAST_FORWARD': {
      if (!isFiniteNumber(event.deltaMs) || event.deltaMs <= 0) return state
      const clockOffsetMs = state.clockOffsetMs + event.deltaMs
      if (!Number.isSafeInteger(Math.trunc(clockOffsetMs)) || Math.abs(clockOffsetMs) > Number.MAX_SAFE_INTEGER / 4) {
        return state
      }
      return { ...state, clockOffsetMs }
    }

    case 'SIMULATE_DUPLICATE_REPORT':
      return simulateDuplicate(state, effectiveNow)

    case 'RESET_DEMO':
      return createInitialState(now)

    default:
      return state
  }
}

/** Pure reducer. Never throws: invalid events return `state` unchanged. */
export function reduce(state: AppState, event: AppEvent, now: number): AppState {
  if (!isFiniteNumber(now)) return state
  try {
    return apply(state, event, now)
  } catch {
    return state
  }
}
