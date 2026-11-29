import {
  DUPLICATE_THRESHOLD_PCT,
  type DefectSeverity,
  type ExistingPhoto,
  type PhotoVerification,
} from './types.ts'

const HASH64_PATTERN = /^[0-9a-fA-F]{16}$/

const NIBBLE_POPCOUNT = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4] as const

export function isValidHash64(hash: unknown): hash is string {
  return typeof hash === 'string' && HASH64_PATTERN.test(hash)
}

/** Hamming distance between two 64-bit hashes (16 hex chars). Invalid input yields the maximum distance, 64. */
export function hammingDistance(a: string, b: string): number {
  if (!isValidHash64(a) || !isValidHash64(b)) return 64
  let distance = 0
  for (let i = 0; i < 16; i++) {
    const xor = parseInt(a[i], 16) ^ parseInt(b[i], 16)
    distance += NIBBLE_POPCOUNT[xor]
  }
  return distance
}

export function similarityPct(a: string, b: string): number {
  return Math.round(((64 - hammingDistance(a, b)) / 64) * 100)
}

export function verifyPhotoFingerprint(
  fingerprint: { hash64: string },
  existingPhotos: readonly ExistingPhoto[],
): PhotoVerification {
  let best = -1
  let bestTicketId: string | null = null
  for (const photo of existingPhotos) {
    if (!isValidHash64(photo.hash64)) continue
    const pct = similarityPct(fingerprint.hash64, photo.hash64)
    if (pct > best) {
      best = pct
      bestTicketId = photo.ticketId
    }
  }
  if (bestTicketId === null) {
    return { status: 'VERIFIED_ORIGINAL', similarityPct: 0, matchedTicketId: null }
  }
  if (best >= DUPLICATE_THRESHOLD_PCT) {
    return { status: 'DUPLICATE_SUSPECTED', similarityPct: best, matchedTicketId: bestTicketId }
  }
  return { status: 'VERIFIED_ORIGINAL', similarityPct: best, matchedTicketId: null }
}

const CRITICAL_KEYWORDS = [
  'atap bocor',
  'bocor atap',
  'bocor deras',
  'struktur',
  'fondasi',
  'pondasi',
  'ambles',
  'penurunan lantai',
  'retak tembus',
  'korslet',
  'korsleting',
  'plafon roboh',
] as const

const MAJOR_KEYWORDS = [
  'rembes',
  'lembap',
  'lembab',
  'pipa',
  'sanitasi',
  'mampet',
  'kloset',
  'pintu seret',
  'tidak bisa dikunci',
  'jendela',
] as const

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim()
}

export function classifyDefectDraft(
  category: string,
  description: string,
  room: string,
): DefectSeverity {
  const text = normalize(`${category} ${description} ${room}`)
  if (CRITICAL_KEYWORDS.some((k) => text.includes(k))) return 'CRITICAL'
  if (MAJOR_KEYWORDS.some((k) => text.includes(k))) return 'MAJOR'
  return 'MINOR'
}
