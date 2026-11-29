import { describe, expect, it } from 'vitest'
import { SLA_DAYS, SLA_DURATION_MS, DAY_MS } from './types.ts'
import {
  classifyDefectDraft,
  hammingDistance,
  isValidHash64,
  similarityPct,
  verifyPhotoFingerprint,
} from './verification.ts'

const ZERO = '0000000000000000'
const ONES = 'ffffffffffffffff'

describe('hammingDistance and similarityPct (Requirement 7.1)', () => {
  it('is 0 for identical hashes and 64 for complementary hashes', () => {
    expect(hammingDistance(ZERO, ZERO)).toBe(0)
    expect(hammingDistance(ZERO, ONES)).toBe(64)
    expect(similarityPct(ZERO, ZERO)).toBe(100)
    expect(similarityPct(ZERO, ONES)).toBe(0)
  })

  it('counts differing bits and is symmetric and case-insensitive', () => {
    expect(hammingDistance('000000000000000f', ZERO)).toBe(4)
    expect(hammingDistance('AbCdEf0123456789', 'abcdef0123456789')).toBe(0)
    expect(hammingDistance('00000000000000ff', ZERO)).toBe(hammingDistance(ZERO, '00000000000000ff'))
  })

  it('rounds like Math.round(((64 - d) / 64) * 100)', () => {
    // d = 4 -> 93.75 -> 94
    expect(similarityPct(ZERO, '000000000000000f')).toBe(94)
    // d = 9 -> 85.9375 -> 86 ; d = 10 -> 84.375 -> 84
    expect(similarityPct(ZERO, '00000000000001ff')).toBe(86)
    expect(similarityPct(ZERO, '00000000000003ff')).toBe(84)
  })

  it('treats invalid hashes as maximum distance without throwing', () => {
    expect(hammingDistance('xyz', ZERO)).toBe(64)
    expect(isValidHash64('0123456789abcdef')).toBe(true)
    expect(isValidHash64('0123456789abcde')).toBe(false)
    expect(isValidHash64(42)).toBe(false)
  })
})

describe('verifyPhotoFingerprint (Requirement 7.2, 7.3)', () => {
  it('returns VERIFIED_ORIGINAL with no existing photos', () => {
    expect(verifyPhotoFingerprint({ hash64: ZERO }, [])).toEqual({
      status: 'VERIFIED_ORIGINAL',
      similarityPct: 0,
      matchedTicketId: null,
    })
  })

  it('flags DUPLICATE_SUSPECTED at 94% and reports the matched ticket', () => {
    const result = verifyPhotoFingerprint({ hash64: '000000000000000f' }, [
      { ticketId: '#A', hash64: ONES },
      { ticketId: '#B', hash64: ZERO },
    ])
    expect(result).toEqual({ status: 'DUPLICATE_SUSPECTED', similarityPct: 94, matchedTicketId: '#B' })
  })

  it('uses the 85% threshold inclusively', () => {
    // d = 9 -> 86% -> duplicate. d = 10 -> 84% -> original.
    const at86 = verifyPhotoFingerprint({ hash64: '00000000000001ff' }, [{ ticketId: '#A', hash64: ZERO }])
    expect(at86.status).toBe('DUPLICATE_SUSPECTED')
    const at84 = verifyPhotoFingerprint({ hash64: '00000000000003ff' }, [{ ticketId: '#A', hash64: ZERO }])
    expect(at84).toEqual({ status: 'VERIFIED_ORIGINAL', similarityPct: 84, matchedTicketId: null })
  })

  it('picks the first of equally similar photos and skips invalid existing hashes', () => {
    const result = verifyPhotoFingerprint({ hash64: ZERO }, [
      { ticketId: '#BAD', hash64: 'nothex' },
      { ticketId: '#FIRST', hash64: ZERO },
      { ticketId: '#SECOND', hash64: ZERO },
    ])
    expect(result.matchedTicketId).toBe('#FIRST')
  })
})

describe('classifyDefectDraft (Requirement 4.1 to 4.5)', () => {
  it('classifies structural and safety keywords as CRITICAL', () => {
    expect(classifyDefectDraft('Atap', 'Atap bocor deras di kamar', 'Kamar')).toBe('CRITICAL')
    expect(classifyDefectDraft('Lain', 'Lantai ambles dekat pintu', 'Teras')).toBe('CRITICAL')
    expect(classifyDefectDraft('Lain', 'Ada retak pada fondasi', 'Teras')).toBe('CRITICAL')
    expect(classifyDefectDraft('Listrik', 'Terjadi korslet di panel', 'Dapur')).toBe('CRITICAL')
    expect(classifyDefectDraft('Lain', 'Plafon roboh sebagian', 'Ruang Tamu')).toBe('CRITICAL')
    expect(classifyDefectDraft('Lain', 'Retak tembus di dinding', 'Dapur')).toBe('CRITICAL')
  })

  it('classifies functional keywords as MAJOR', () => {
    expect(classifyDefectDraft('Air', 'Dinding rembes saat hujan', 'Kamar')).toBe('MAJOR')
    expect(classifyDefectDraft('Air', 'Saluran mampet', 'Kamar Mandi')).toBe('MAJOR')
    expect(classifyDefectDraft('Air', 'Kloset tidak mengalir', 'Kamar Mandi')).toBe('MAJOR')
    expect(classifyDefectDraft('Pintu', 'Pintu seret', 'Kamar')).toBe('MAJOR')
    expect(classifyDefectDraft('Lain', 'Jendela miring', 'Kamar')).toBe('MAJOR')
    expect(classifyDefectDraft('Lain', 'Dinding lembap', 'Kamar')).toBe('MAJOR')
  })

  it('defaults to MINOR for finishing issues', () => {
    expect(classifyDefectDraft('Finishing', 'Retak rambut pada plesteran', 'Kamar')).toBe('MINOR')
    expect(classifyDefectDraft('Finishing', 'Cat mengelupas', 'Teras')).toBe('MINOR')
    expect(classifyDefectDraft('Finishing', 'Nat keramik kurang rapi', 'Teras')).toBe('MINOR')
    expect(classifyDefectDraft('', '', '')).toBe('MINOR')
  })

  it('prefers CRITICAL over MAJOR when both match, ignoring case and extra spaces', () => {
    expect(classifyDefectDraft('Air', 'PIPA   bocor dan  ATAP   BOCOR', 'Dapur')).toBe('CRITICAL')
  })

  it('is deterministic', () => {
    const a = classifyDefectDraft('Air', 'Dinding rembes', 'Kamar')
    const b = classifyDefectDraft('Air', 'Dinding rembes', 'Kamar')
    expect(a).toBe(b)
  })

  it('exposes SLA durations of 3, 7 and 14 days', () => {
    expect(SLA_DAYS).toEqual({ CRITICAL: 3, MAJOR: 7, MINOR: 14 })
    expect(SLA_DURATION_MS).toEqual({ CRITICAL: 3 * DAY_MS, MAJOR: 7 * DAY_MS, MINOR: 14 * DAY_MS })
  })
})
