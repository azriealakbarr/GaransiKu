import { DAY_MS, SLA_DAYS } from '../../core/types'
import type { DefectSeverity, DefectTicket, SlaStatus, TicketStatus, WarrantyTone } from '../../core/types'

const HOUR_MS = 3_600_000
const MINUTE_MS = 60_000

export const SEVERITY_LABEL: Record<DefectSeverity, string> = {
  CRITICAL: 'Kritis (P1)',
  MAJOR: 'Mayor (P2)',
  MINOR: 'Minor (P3)',
}

export const SEVERITY_SHORT: Record<DefectSeverity, string> = {
  CRITICAL: 'P1',
  MAJOR: 'P2',
  MINOR: 'P3',
}

/** Text and fill colors from design.md section 2 (all pass WCAG AA on white). */
export const SEVERITY_STYLE: Record<DefectSeverity, { text: string; fill: string; solid: string }> = {
  CRITICAL: { text: '#D70015', fill: 'rgba(255, 59, 48, 0.12)', solid: '#FF3B30' },
  MAJOR: { text: '#B25000', fill: 'rgba(255, 149, 0, 0.14)', solid: '#FF9500' },
  MINOR: { text: '#0055D4', fill: 'rgba(0, 122, 255, 0.12)', solid: '#007AFF' },
}

export const DONE_STYLE = { text: '#007A3D', fill: 'rgba(52, 199, 89, 0.14)', solid: '#34C759' }

export const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: 'Dilaporkan',
  IN_PROGRESS: 'Ditangani Tukang',
  AWAITING_BUYER_CONFIRMATION: 'Menunggu Konfirmasi Pembeli',
  REOPENED: 'Diajukan Ulang',
  RESOLVED: 'Selesai',
}

export const TIMELINE_STEPS = [
  'Dilaporkan',
  'Ditangani Tukang',
  'Menunggu Konfirmasi Pembeli',
  'Selesai',
] as const

/** Index of the current step in `TIMELINE_STEPS` for a status. */
export function timelineIndex(status: TicketStatus): number {
  switch (status) {
    case 'OPEN':
    case 'REOPENED':
      return 0
    case 'IN_PROGRESS':
      return 1
    case 'AWAITING_BUYER_CONFIRMATION':
      return 2
    case 'RESOLVED':
      return 3
  }
}

export const SLA_LABEL: Record<SlaStatus, string> = {
  ON_TRACK: 'Sesuai SLA',
  APPROACHING_SLA: 'Mendekati SLA',
  SLA_BREACHED: 'Melewati SLA',
  RESOLVED_ON_TIME: 'Selesai tepat waktu',
  RESOLVED_LATE: 'Selesai terlambat',
}

export const SLA_STYLE: Record<SlaStatus, { text: string; fill: string }> = {
  ON_TRACK: { text: '#007A3D', fill: 'rgba(52, 199, 89, 0.14)' },
  APPROACHING_SLA: { text: '#B25000', fill: 'rgba(255, 149, 0, 0.14)' },
  SLA_BREACHED: { text: '#D70015', fill: 'rgba(255, 59, 48, 0.12)' },
  RESOLVED_ON_TIME: { text: '#007A3D', fill: 'rgba(52, 199, 89, 0.14)' },
  RESOLVED_LATE: { text: '#B25000', fill: 'rgba(255, 149, 0, 0.14)' },
}

export const WARRANTY_STYLE: Record<WarrantyTone, { bar: string; glow: string; label: string }> = {
  TEAL: { bar: '#2DD4BF', glow: 'rgba(45, 212, 191, 0.55)', label: 'Masa retensi aman' },
  AMBER: { bar: '#FBBF24', glow: 'rgba(251, 191, 36, 0.55)', label: 'Masa retensi menipis' },
  RED: { bar: '#FB7185', glow: 'rgba(251, 113, 133, 0.6)', label: 'Segera berakhir' },
  EXPIRED: { bar: '#CBD5E1', glow: 'rgba(203, 213, 225, 0.35)', label: 'Masa retensi berakhir' },
}

/** Compact countdown text, e.g. `2 hari 14 jam` or `5 jam 08 menit`. */
export function formatDuration(ms: number): string {
  const abs = Math.abs(ms)
  const d = Math.floor(abs / DAY_MS)
  const h = Math.floor((abs % DAY_MS) / HOUR_MS)
  const m = Math.floor((abs % HOUR_MS) / MINUTE_MS)
  if (d > 0) return `${d} hari ${h} jam`
  if (h > 0) return `${h} jam ${String(m).padStart(2, '0')} menit`
  return `${m} menit`
}

/** SLA countdown for an unresolved ticket. */
export function formatSlaCountdown(ticket: DefectTicket, effectiveNow: number): string {
  if (ticket.status === 'RESOLVED') return 'Selesai'
  const remaining = ticket.slaDeadlineAt - effectiveNow
  return remaining >= 0 ? `Sisa ${formatDuration(remaining)}` : `Lewat ${formatDuration(remaining)}`
}

const dateTimeFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const dateFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const shortTimeFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatDateTime(ms: number): string {
  return dateTimeFmt.format(ms)
}
export function formatDate(ms: number): string {
  return dateFmt.format(ms)
}
export function formatShortDateTime(ms: number): string {
  return shortTimeFmt.format(ms)
}

export function slaDaysFor(severity: DefectSeverity): number {
  return SLA_DAYS[severity]
}

export const DEFECT_CATEGORIES: readonly string[] = [
  'Atap & Struktur',
  'Dinding & Plesteran',
  'Instalasi Air & Sanitasi',
  'Instalasi Listrik',
  'Pintu & Jendela',
  'Lantai & Keramik',
  'Finishing',
  'Lainnya',
]

const DEFECT_LABELS: ReadonlyArray<readonly [string, string]> = [
  ['atap bocor', 'Atap Bocor'],
  ['bocor atap', 'Atap Bocor'],
  ['plafon roboh', 'Plafon Roboh'],
  ['fondasi', 'Masalah Fondasi'],
  ['pondasi', 'Masalah Fondasi'],
  ['ambles', 'Lantai Ambles'],
  ['retak tembus', 'Retak Tembus Struktur'],
  ['struktur', 'Masalah Struktur'],
  ['korslet', 'Korsleting Listrik'],
  ['rembes', 'Rembesan Air'],
  ['lembap', 'Dinding Lembap'],
  ['lembab', 'Dinding Lembap'],
  ['pipa', 'Masalah Pipa Air'],
  ['mampet', 'Saluran Mampet'],
  ['kloset', 'Masalah Kloset'],
  ['sanitasi', 'Masalah Sanitasi'],
  ['pintu seret', 'Pintu Seret'],
  ['tidak bisa dikunci', 'Kunci Tidak Berfungsi'],
  ['jendela', 'Masalah Jendela'],
  ['retak rambut', 'Retak Rambut'],
  ['nat', 'Nat Keramik'],
  ['keramik', 'Keramik Bermasalah'],
  ['plester', 'Plesteran Bermasalah'],
  ['cat', 'Cat Bermasalah'],
]

/** Short defect name for the AI suggestion card, e.g. `Rembesan Air`. Falls back to the category. */
export function describeDefect(category: string, description: string): string {
  const text = `${description} ${category}`.toLowerCase()
  for (const [keyword, label] of DEFECT_LABELS) {
    const pattern = keyword.length <= 3 ? new RegExp(`\\b${keyword}\\b`) : null
    if (pattern ? pattern.test(text) : text.includes(keyword)) return label
  }
  return category
}
