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

/**
 * Siteplan legend in two inks. Severity is told apart by fill weight, not hue:
 * P1 solid red, P2 red outline, P3 blue outline. Every badge also carries its label.
 */
export const SEVERITY_STYLE: Record<DefectSeverity, { text: string; fill: string; solid: string; border: string }> = {
  CRITICAL: { text: '#FFFFFF', fill: '#E30613', solid: '#E30613', border: '#E30613' },
  MAJOR: { text: '#BC0510', fill: '#FFFFFF', solid: '#BC0510', border: '#E30613' },
  MINOR: { text: '#0047D1', fill: '#FFFFFF', solid: '#0057FF', border: '#0057FF' },
}

export const DONE_STYLE = { text: '#0047D1', fill: '#EEF3FF', solid: '#0047D1', border: '#B9CDFF' }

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

export const SLA_STYLE: Record<SlaStatus, { text: string; fill: string; border: string }> = {
  ON_TRACK: { text: '#0047D1', fill: '#FFFFFF', border: '#8AABFF' },
  APPROACHING_SLA: { text: '#BC0510', fill: '#FFF1F1', border: '#F98F94' },
  SLA_BREACHED: { text: '#FFFFFF', fill: '#E30613', border: '#E30613' },
  RESOLVED_ON_TIME: { text: '#0047D1', fill: '#EEF3FF', border: '#B9CDFF' },
  RESOLVED_LATE: { text: '#BC0510', fill: '#FFFFFF', border: '#F98F94' },
}

/** Bar and label colours as printed on the blue Paspor card. */
export const WARRANTY_STYLE: Record<WarrantyTone, { bar: string; glow: string; label: string }> = {
  TEAL: { bar: '#FFFFFF', glow: 'transparent', label: 'Masa retensi aman' },
  AMBER: { bar: '#FFFFFF', glow: 'transparent', label: 'Masa retensi menipis' },
  RED: { bar: '#E30613', glow: 'transparent', label: 'Segera berakhir' },
  EXPIRED: { bar: '#8B9BC2', glow: 'transparent', label: 'Masa retensi berakhir' },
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
