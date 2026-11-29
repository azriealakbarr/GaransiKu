import {
  DAY_MS,
  SLA_DURATION_MS,
  type AppState,
  type DefectSeverity,
  type DefectTicket,
  type Developer,
  type ExistingPhoto,
  type FloorplanPin,
  type PhotoEvidence,
  type TicketStatus,
  type UnitPassport,
} from './types.ts'
import { verifyPhotoFingerprint } from './verification.ts'

export const ACTIVE_SIPETRUK_ID = 'SPK-2026-JB-04819'
export const REFERENCE_TICKET_ID = '#GK-2026-0089'
export const REFERENCE_HASH = 'e512148239292d22'
/** Reference hash with its lowest 4 bits flipped: Hamming distance 4, similarity 94%. */
export const SIMULATED_DUPLICATE_HASH = 'e512148239292d2d'
export const SIMULATED_DUPLICATE_URL = 'seed://photos/simulated-duplicate'
export const FIRST_FREE_TICKET_SEQ = 143

const HOUR_MS = 3_600_000

export const SEED_DEVELOPERS: readonly Developer[] = [
  { id: 'dev-harmoni', name: 'PT Harmoni Graha Sejahtera (simulasi)', kanwil: 'Kanwil Jabodetabek' },
  { id: 'dev-nusantara', name: 'PT Nusantara Bumi Asri (simulasi)', kanwil: 'Kanwil Jawa Barat' },
  { id: 'dev-cakrawala', name: 'PT Cakrawala Karya Hunian (simulasi)', kanwil: 'Kanwil Jabodetabek' },
  { id: 'dev-tirta', name: 'PT Tirta Wangun Propertindo (simulasi)', kanwil: 'Kanwil Jawa Barat' },
]

interface SeedSpec {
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
  createdAgoMs: number
  resolvedAgoMs: number | null
  beforeHash: string
  afterHash: string | null
  assigneeName: string | null
  repairNote: string | null
}

function buildUnits(now: number): UnitPassport[] {
  return [
    {
      sipetrukId: ACTIVE_SIPETRUK_ID,
      projectName: 'Griya Harmoni Sejahtera',
      address: 'Blok B-14, Kab. Bogor',
      unitType: '36/60',
      developerId: 'dev-harmoni',
      retentionDays: 100,
      bastSignedAt: now - 26 * DAY_MS,
    },
    {
      sipetrukId: 'SPK-2026-JB-04820',
      projectName: 'Griya Harmoni Sejahtera',
      address: 'Blok B-15, Kab. Bogor',
      unitType: '36/60',
      developerId: 'dev-harmoni',
      retentionDays: 100,
      bastSignedAt: now - 45 * DAY_MS,
    },
    {
      sipetrukId: 'SPK-2026-JB-05102',
      projectName: 'Nusantara Residence Cibitung',
      address: 'Blok C-03, Kab. Bekasi',
      unitType: '36/60',
      developerId: 'dev-nusantara',
      retentionDays: 90,
      bastSignedAt: now - 40 * DAY_MS,
    },
    {
      sipetrukId: 'SPK-2026-JB-03377',
      projectName: 'Cakrawala Hunian Cileungsi',
      address: 'Blok A-21, Kab. Bogor',
      unitType: '36/60',
      developerId: 'dev-cakrawala',
      retentionDays: 120,
      bastSignedAt: now - 30 * DAY_MS,
    },
    {
      sipetrukId: 'SPK-2026-JB-02250',
      projectName: 'Tirta Wangun Bandung Timur',
      address: 'Blok D-09, Kab. Bandung',
      unitType: '36/60',
      developerId: 'dev-tirta',
      retentionDays: 100,
      bastSignedAt: now - 40 * DAY_MS,
    },
  ]
}

const SEED_SPECS: readonly SeedSpec[] = [
  {
    id: REFERENCE_TICKET_ID,
    sipetrukId: 'SPK-2026-JB-04820',
    developerId: 'dev-harmoni',
    category: 'Finishing',
    title: 'Cat Dinding Mengelupas Ruang Tamu',
    description: 'Cat dinding mengelupas di sisi depan ruang tamu.',
    room: 'Ruang Tamu',
    severity: 'MINOR',
    status: 'RESOLVED',
    pin: { xPct: 30, yPct: 70 },
    createdAgoMs: 35 * DAY_MS,
    resolvedAgoMs: 30 * DAY_MS,
    beforeHash: REFERENCE_HASH,
    afterHash: '02f0ee99731c9452',
    assigneeName: 'Pak Ridwan',
    repairNote: 'Pengecatan ulang dinding depan.',
  },
  {
    id: '#GK-2026-0119',
    sipetrukId: ACTIVE_SIPETRUK_ID,
    developerId: 'dev-harmoni',
    category: 'Finishing',
    title: 'Retak Rambut Plesteran Kamar Depan',
    description: 'Retak rambut pada plesteran dinding kamar depan.',
    room: 'Kamar Depan',
    severity: 'MINOR',
    status: 'RESOLVED',
    pin: { xPct: 22, yPct: 28 },
    createdAgoMs: 20 * DAY_MS,
    resolvedAgoMs: 12 * DAY_MS,
    beforeHash: 'f3f49249dc28ff90',
    afterHash: 'e255accb1a466884',
    assigneeName: 'Pak Darmawan',
    repairNote: 'Plesteran diperbaiki dan dicat ulang.',
  },
  {
    id: '#GK-2026-0138',
    sipetrukId: ACTIVE_SIPETRUK_ID,
    developerId: 'dev-harmoni',
    category: 'Instalasi Air & Sanitasi',
    title: 'Rembesan Air Dinding Kamar Mandi',
    description: 'Rembesan air pada dinding kamar mandi, dinding terasa lembap.',
    room: 'Kamar Mandi',
    severity: 'MAJOR',
    status: 'AWAITING_BUYER_CONFIRMATION',
    pin: { xPct: 78, yPct: 62 },
    createdAgoMs: 5 * DAY_MS,
    resolvedAgoMs: null,
    beforeHash: 'f38b2ffc80a4df5a',
    afterHash: 'a5aec7978306d03b',
    assigneeName: 'Pak Darmawan',
    repairNote: 'Sambungan pipa diganti dan dinding dilapis waterproofing.',
  },
  {
    id: '#GK-2026-0142',
    sipetrukId: ACTIVE_SIPETRUK_ID,
    developerId: 'dev-harmoni',
    category: 'Atap & Struktur',
    title: 'Atap Bocor di Ruang Utama',
    description: 'Atap bocor deras di ruang utama saat hujan.',
    room: 'Ruang Utama',
    severity: 'CRITICAL',
    status: 'OPEN',
    pin: { xPct: 45, yPct: 38 },
    createdAgoMs: 1 * DAY_MS,
    resolvedAgoMs: null,
    beforeHash: '51c9bc701e7ea419',
    afterHash: null,
    assigneeName: null,
    repairNote: null,
  },
  {
    id: '#GK-2026-0131',
    sipetrukId: 'SPK-2026-JB-05102',
    developerId: 'dev-nusantara',
    category: 'Struktur',
    title: 'Retak Tembus Struktur Dinding Dapur',
    description: 'Retak tembus struktur dinding dapur melebar.',
    room: 'Dapur',
    severity: 'CRITICAL',
    status: 'OPEN',
    pin: { xPct: 70, yPct: 25 },
    createdAgoMs: 6 * DAY_MS,
    resolvedAgoMs: null,
    beforeHash: '9f19950499dd251d',
    afterHash: null,
    assigneeName: null,
    repairNote: null,
  },
  {
    id: '#GK-2026-0127',
    sipetrukId: 'SPK-2026-JB-05102',
    developerId: 'dev-nusantara',
    category: 'Instalasi Listrik',
    title: 'Korsleting Listrik Utama',
    description: 'Korsleting pada panel listrik utama.',
    room: 'Ruang Keluarga',
    severity: 'CRITICAL',
    status: 'OPEN',
    pin: { xPct: 55, yPct: 80 },
    createdAgoMs: 1 * DAY_MS,
    resolvedAgoMs: null,
    beforeHash: '6bad6be28e7aa6e9',
    afterHash: null,
    assigneeName: null,
    repairNote: null,
  },
  {
    id: '#GK-2026-0112',
    sipetrukId: 'SPK-2026-JB-03377',
    developerId: 'dev-cakrawala',
    category: 'Pintu & Jendela',
    title: 'Pintu Seret dan Jendela Sulit Dikunci',
    description: 'Pintu seret dan jendela tidak bisa dikunci.',
    room: 'Kamar Tidur',
    severity: 'MAJOR',
    status: 'OPEN',
    pin: { xPct: 15, yPct: 55 },
    createdAgoMs: 12 * DAY_MS,
    resolvedAgoMs: null,
    beforeHash: '9293de8fc88b2875',
    afterHash: null,
    assigneeName: null,
    repairNote: null,
  },
  {
    id: '#GK-2026-0104',
    sipetrukId: 'SPK-2026-JB-03377',
    developerId: 'dev-cakrawala',
    category: 'Instalasi Air & Sanitasi',
    title: 'Pipa Air Bocor di Dinding Dapur',
    description: 'Pipa air bocor di dinding dapur.',
    room: 'Dapur',
    severity: 'MAJOR',
    status: 'IN_PROGRESS',
    pin: { xPct: 82, yPct: 40 },
    createdAgoMs: 9 * DAY_MS,
    resolvedAgoMs: null,
    beforeHash: 'c6cd75e9bb049a79',
    afterHash: null,
    assigneeName: 'Pak Slamet',
    repairNote: null,
  },
  {
    id: '#GK-2026-0097',
    sipetrukId: 'SPK-2026-JB-02250',
    developerId: 'dev-tirta',
    category: 'Finishing',
    title: 'Nat Keramik Kurang Rapi di Teras',
    description: 'Nat keramik kurang rapi di teras depan.',
    room: 'Teras',
    severity: 'MINOR',
    status: 'RESOLVED',
    pin: { xPct: 50, yPct: 92 },
    createdAgoMs: 30 * DAY_MS,
    resolvedAgoMs: 20 * DAY_MS,
    beforeHash: '7dabe929c4a334bf',
    afterHash: '00a61f933d6c51e3',
    assigneeName: 'Pak Yusuf',
    repairNote: 'Nat keramik diisi ulang.',
  },
  {
    id: '#GK-2026-0093',
    sipetrukId: 'SPK-2026-JB-02250',
    developerId: 'dev-tirta',
    category: 'Instalasi Air & Sanitasi',
    title: 'Saluran Sanitasi Mampet',
    description: 'Saluran sanitasi mampet di kamar mandi belakang.',
    room: 'Kamar Mandi',
    severity: 'MAJOR',
    status: 'IN_PROGRESS',
    pin: { xPct: 85, yPct: 75 },
    createdAgoMs: 2 * DAY_MS,
    resolvedAgoMs: null,
    beforeHash: '498893101c593af5',
    afterHash: null,
    assigneeName: 'Pak Yusuf',
    repairNote: null,
  },
]

function buildSeedTickets(now: number): DefectTicket[] {
  const tickets: DefectTicket[] = []
  const photos: ExistingPhoto[] = []

  for (const spec of SEED_SPECS) {
    const createdAt = now - spec.createdAgoMs
    const capturedAt = createdAt - 2 * HOUR_MS
    const before: PhotoEvidence = {
      hash64: spec.beforeHash,
      photoUrl: `seed://photos/${spec.id.slice(1).toLowerCase()}-before`,
      capturedAt,
      verification: verifyPhotoFingerprint({ hash64: spec.beforeHash }, photos),
    }
    photos.push({ ticketId: spec.id, hash64: spec.beforeHash })

    let after: PhotoEvidence | null = null
    if (spec.afterHash !== null) {
      const afterCapturedAt =
        spec.resolvedAgoMs !== null ? now - spec.resolvedAgoMs - HOUR_MS : now - 12 * HOUR_MS
      after = {
        hash64: spec.afterHash,
        photoUrl: `seed://photos/${spec.id.slice(1).toLowerCase()}-after`,
        capturedAt: afterCapturedAt,
        verification: verifyPhotoFingerprint({ hash64: spec.afterHash }, photos),
      }
      photos.push({ ticketId: spec.id, hash64: spec.afterHash })
    }

    const slaDurationMs = SLA_DURATION_MS[spec.severity]
    tickets.push({
      id: spec.id,
      sipetrukId: spec.sipetrukId,
      developerId: spec.developerId,
      category: spec.category,
      title: spec.title,
      description: spec.description,
      room: spec.room,
      severity: spec.severity,
      status: spec.status,
      pin: spec.pin,
      createdAt,
      capturedAt,
      slaDurationMs,
      slaDeadlineAt: createdAt + slaDurationMs,
      resolvedAt: spec.resolvedAgoMs !== null ? now - spec.resolvedAgoMs : null,
      reopenCount: 0,
      beforePhoto: before,
      afterPhoto: after,
      assigneeName: spec.assigneeName,
      repairNote: spec.repairNote,
      rejectReason: null,
    })
  }
  return tickets
}

export function createInitialState(now: number): AppState {
  return {
    activeRole: 'BUYER',
    activeSipetrukId: ACTIVE_SIPETRUK_ID,
    units: buildUnits(now),
    developers: SEED_DEVELOPERS.map((d) => ({ ...d })),
    tickets: buildSeedTickets(now),
    offlineQueue: [],
    isOffline: false,
    clockOffsetMs: 0,
    nextTicketSeq: FIRST_FREE_TICKET_SEQ,
    nextQueueSeq: 1,
  }
}
