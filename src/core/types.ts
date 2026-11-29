export const DAY_MS = 86_400_000

export type DefectSeverity = 'CRITICAL' | 'MAJOR' | 'MINOR'

export const SLA_DAYS: Readonly<Record<DefectSeverity, number>> = {
  CRITICAL: 3,
  MAJOR: 7,
  MINOR: 14,
}

export const SLA_DURATION_MS: Readonly<Record<DefectSeverity, number>> = {
  CRITICAL: SLA_DAYS.CRITICAL * DAY_MS,
  MAJOR: SLA_DAYS.MAJOR * DAY_MS,
  MINOR: SLA_DAYS.MINOR * DAY_MS,
}

/** Similarity (percent) at or above which a photo is flagged. */
export const DUPLICATE_THRESHOLD_PCT = 85

export type Role = 'BUYER' | 'DEVELOPER' | 'BTN'

export type TicketStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'AWAITING_BUYER_CONFIRMATION'
  | 'REOPENED'
  | 'RESOLVED'

export type SlaStatus =
  | 'ON_TRACK'
  | 'APPROACHING_SLA'
  | 'SLA_BREACHED'
  | 'RESOLVED_ON_TIME'
  | 'RESOLVED_LATE'

export type WarrantyTone = 'TEAL' | 'AMBER' | 'RED' | 'EXPIRED'

export type VerificationStatus = 'VERIFIED_ORIGINAL' | 'DUPLICATE_SUSPECTED'

export type RiskCategory = 'HIJAU' | 'PANTAU' | 'RISIKO_TINGGI'

export interface UnitPassport {
  sipetrukId: string
  projectName: string
  address: string
  unitType: string
  developerId: string
  retentionDays: number
  bastSignedAt: number
}

export interface Developer {
  id: string
  name: string
  kanwil: string
}

/** Output of the effects layer: 64-bit dHash as 16 hex characters. */
export interface PhotoFingerprint {
  hash64: string
  photoUrl: string
}

export interface PhotoVerification {
  status: VerificationStatus
  similarityPct: number
  matchedTicketId: string | null
}

export interface PhotoEvidence extends PhotoFingerprint {
  capturedAt: number
  verification: PhotoVerification
}

export interface ExistingPhoto {
  ticketId: string
  hash64: string
}

export interface FloorplanPin {
  xPct: number
  yPct: number
}

export interface DefectDraft {
  category: string
  title?: string
  description: string
  room: string
}

export interface DefectTicket {
  id: string
  sipetrukId: string
  developerId: string
  category: string
  title: string
  description: string
  room: string
  severity: DefectSeverity
  status: TicketStatus
  pin: FloorplanPin
  /** When the ticket entered `tickets` (effectiveNow). SLA starts here. */
  createdAt: number
  /** When the before photo was taken. Used for warranty eligibility. */
  capturedAt: number
  slaDurationMs: number
  slaDeadlineAt: number
  resolvedAt: number | null
  reopenCount: number
  beforePhoto: PhotoEvidence
  afterPhoto: PhotoEvidence | null
  assigneeName: string | null
  repairNote: string | null
  rejectReason: string | null
}

export interface QueuedDefectReport {
  queueId: string
  sipetrukId: string
  draft: DefectDraft
  pin: FloorplanPin
  capturedAt: number
  photo: PhotoFingerprint
  /** effectiveNow when the item was queued. */
  queuedAt: number
}

export interface AppState {
  activeRole: Role
  activeSipetrukId: string
  units: UnitPassport[]
  developers: Developer[]
  tickets: DefectTicket[]
  offlineQueue: QueuedDefectReport[]
  isOffline: boolean
  clockOffsetMs: number
  nextTicketSeq: number
  nextQueueSeq: number
}

export type AppEvent =
  | { type: 'SET_ACTIVE_ROLE'; role: Role }
  | { type: 'SELECT_UNIT_BY_SIPETRUK'; sipetrukId: string }
  | {
      type: 'SUBMIT_DEFECT'
      draft: DefectDraft
      pin: FloorplanPin
      capturedAt: number
      photoFingerprint: PhotoFingerprint
    }
  | { type: 'SET_OFFLINE_MODE'; isOffline: boolean }
  | { type: 'SYNC_OFFLINE_QUEUE' }
  | { type: 'START_REPAIR'; ticketId: string; assigneeName: string; note: string }
  | {
      type: 'SUBMIT_REPAIR_PROOF'
      ticketId: string
      afterPhotoFingerprint: string
      afterPhotoUrl: string
      repairNote: string
    }
  | { type: 'BUYER_CONFIRM_RESOLVE'; ticketId: string }
  | { type: 'BUYER_REJECT_REPAIR'; ticketId: string; reason: string }
  | { type: 'FAST_FORWARD'; deltaMs: number }
  | { type: 'SIMULATE_DUPLICATE_REPORT' }
  | { type: 'RESET_DEMO' }

export interface WarrantyStatus {
  deadlineAt: number
  retentionDays: number
  remainingDays: number
  tone: WarrantyTone
}

export interface DeveloperScorecard {
  developerId: string
  developerName: string
  kanwil: string
  ticketCount: number
  breachedTicketCount: number
  activeBreachedCount: number
  openCriticalCount: number
  duplicateAlertCount: number
  totalReopenCount: number
  score: number
  riskCategory: RiskCategory
  retentionReleaseEligible: boolean
}

export type EarlyWarningKind = 'DUPLICATE_PHOTO' | 'SLA_BREACHED' | 'CRITICAL_SPIKE'

export interface EarlyWarning {
  id: string
  kind: EarlyWarningKind
  developerId: string
  ticketId: string | null
  message: string
}
