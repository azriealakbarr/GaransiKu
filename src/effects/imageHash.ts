import type { PhotoFingerprint } from '../core/types'

export interface CapturedPhotoFingerprint extends PhotoFingerprint {
  capturedAt: number
}

/* ---------- dHash ---------- */

const HASH_W = 9
const HASH_H = 8

/**
 * Difference hash over a 9x8 grayscale grid (row-major, 72 values).
 * Bit = 1 when a pixel is brighter than its right neighbour. 8 rows x 8 comparisons = 64 bits.
 * Returns 16 lowercase hex characters.
 */
export function dHashFromGray(gray: ArrayLike<number>): string {
  if (gray.length < HASH_W * HASH_H) throw new RangeError('dHash needs 72 grayscale values')
  let hex = ''
  for (let y = 0; y < HASH_H; y++) {
    let nibble = 0
    for (let x = 0; x < 8; x++) {
      const left = gray[y * HASH_W + x]
      const right = gray[y * HASH_W + x + 1]
      nibble = (nibble << 1) | (left > right ? 1 : 0)
      if (x === 3 || x === 7) {
        hex += nibble.toString(16)
        nibble = 0
      }
    }
  }
  return hex
}

/** Deterministic 64-bit FNV-1a style fallback when no canvas is available (tests, old browsers). */
export function fallbackHash64(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193 ^ 0xdeadbeef
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0
    h2 = (h2 ^ (h2 >>> 13)) >>> 0
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')
}

/* ---------- image loading ---------- */

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read failed')))
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image decode failed'))
    img.src = src
  })
}

/** Luma from RGBA bytes (Rec. 601). */
function toGray(rgba: Uint8ClampedArray): number[] {
  const out: number[] = []
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    out.push(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2])
  }
  return out
}

function hashImage(img: CanvasImageSource): string {
  const canvas = document.createElement('canvas')
  canvas.width = HASH_W
  canvas.height = HASH_H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('2d context unavailable')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, HASH_W, HASH_H)
  return dHashFromGray(toGray(ctx.getImageData(0, 0, HASH_W, HASH_H).data))
}

/** Downscaled JPEG data URL so persisted tickets stay small. */
function compress(img: HTMLImageElement, maxEdge = 960): string | null {
  try {
    const w = img.naturalWidth || img.width
    const h = img.naturalHeight || img.height
    if (!w || !h) return null
    const scale = Math.min(1, maxEdge / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.82)
  } catch {
    return null
  }
}

/**
 * Computes the 64-bit dHash of a camera/file photo in the browser.
 * `photoUrl` is always a self-contained data URL so it renders offline and survives reloads.
 * Never rejects: on decode or canvas failure it falls back to a deterministic hash of the input.
 */
export async function computePhotoFingerprint(
  fileOrDataUrl: Blob | string,
  capturedAt: number,
): Promise<CapturedPhotoFingerprint> {
  let dataUrl: string
  try {
    dataUrl = typeof fileOrDataUrl === 'string' ? fileOrDataUrl : await readFileAsDataUrl(fileOrDataUrl)
  } catch {
    const sample = createSamplePhotoDataUrl('generic', `unreadable-${capturedAt}`)
    return { hash64: fallbackHash64(sample), photoUrl: sample, capturedAt }
  }

  try {
    const img = await loadImage(dataUrl)
    const hash64 = hashImage(img)
    const photoUrl = typeof fileOrDataUrl === 'string' ? dataUrl : (compress(img) ?? dataUrl)
    return { hash64, photoUrl, capturedAt }
  } catch {
    return { hash64: fallbackHash64(dataUrl), photoUrl: dataUrl, capturedAt }
  }
}

/* ---------- real sample photos (public/photos/) + SVG fallback ---------- */

export type SampleScene = 'roof' | 'seep' | 'crack' | 'paint' | 'generic'

const REAL_SAMPLE_PHOTOS: Readonly<Record<SampleScene, { before: string; after: string }>> = {
  roof: { before: '/photos/roof-before.jpg', after: '/photos/roof-after.png' },
  seep: { before: '/photos/seep-before.jpg', after: '/photos/seep-after.jpg' },
  crack: { before: '/photos/crack-before.jpg', after: '/photos/crack-after.jpg' },
  paint: { before: '/photos/seep-before.jpg', after: '/photos/seep-after.jpg' },
  generic: { before: '/photos/crack-before.jpg', after: '/photos/crack-after.jpg' },
}

export function getRealSamplePhotoUrl(scene: SampleScene, repaired = false): string {
  const pair = REAL_SAMPLE_PHOTOS[scene]
  return repaired ? pair.after : pair.before
}

export function inferSceneFromTicket(category: string, title: string): SampleScene {
  const text = `${category} ${title}`.toLowerCase()
  if (text.includes('atap') || text.includes('plafon') || text.includes('genteng')) return 'roof'
  if (text.includes('rembes') || text.includes('air') || text.includes('pipa') || text.includes('sanitasi') || text.includes('cat')) {
    return 'seep'
  }
  if (text.includes('retak') || text.includes('struktur') || text.includes('dinding')) return 'crack'
  return 'crack'
}

function rng(seed: string): () => number {
  let s = parseInt(fallbackHash64(seed).slice(0, 8), 16) || 1
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 0x100000000
  }
}

function sceneBody(scene: SampleScene, repaired: boolean, r: () => number): string {
  const wall = repaired ? '#E9EEF2' : '#D9DEE3'
  const base = `<rect width="640" height="480" fill="${wall}"/><rect y="400" width="640" height="80" fill="#B9B2A6"/><rect y="396" width="640" height="6" fill="#9C9486"/>`
  if (repaired) {
    return `${base}<rect x="40" y="40" width="560" height="340" rx="6" fill="#F4F7F9"/><path d="M270 240l40 40 80-90" fill="none" stroke="#0D9488" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  switch (scene) {
    case 'roof': {
      const drips = Array.from({ length: 5 }, (_, i) => {
        const x = 200 + i * 55 + Math.round(r() * 20)
        return `<path d="M${x} 150 q-10 40 0 90 q10 -50 0 -90z" fill="#5B7FA3" opacity="0.7"/>`
      }).join('')
      return `<rect width="640" height="400" fill="#E4E7EA"/><rect y="400" width="640" height="80" fill="#B9B2A6"/><rect width="640" height="110" fill="#CBD0D5"/><ellipse cx="320" cy="130" rx="190" ry="70" fill="#8C7B5A" opacity="0.55"/><ellipse cx="320" cy="130" rx="120" ry="42" fill="#6E5E40" opacity="0.5"/>${drips}<ellipse cx="320" cy="430" rx="150" ry="20" fill="#5B7FA3" opacity="0.45"/>`
    }
    case 'seep': {
      return `${base}<path d="M60 400 C 90 250 160 230 200 120 C 260 60 380 80 430 150 C 480 230 540 300 580 400z" fill="#7A8A8E" opacity="0.45"/><path d="M130 400 C 160 300 220 270 260 190 C 320 150 400 170 440 230 C 470 290 500 340 520 400z" fill="#5E7075" opacity="0.5"/><g stroke="#EEF2F3" stroke-width="2" opacity="0.7"><path d="M40 330h560M40 260h560M40 190h560M40 120h560M40 50h560"/></g>`
    }
    case 'crack': {
      let d = 'M120 90'
      let x = 120
      let y = 90
      for (let i = 0; i < 9; i++) {
        x += 30 + Math.round(r() * 30)
        y += Math.round((r() - 0.3) * 60)
        d += ` L${x} ${y}`
      }
      return `${base}<path d="${d}" fill="none" stroke="#3B3F44" stroke-width="3" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="1" opacity="0.5" transform="translate(2 2)"/>`
    }
    case 'paint': {
      const flakes = Array.from({ length: 9 }, () => {
        const cx = 80 + Math.round(r() * 480)
        const cy = 60 + Math.round(r() * 280)
        const rx = 14 + Math.round(r() * 28)
        return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${Math.round(rx * 0.7)}" fill="#B7AC95" opacity="0.85"/>`
      }).join('')
      return `${base}${flakes}`
    }
    default: {
      const blobs = Array.from({ length: 4 }, () => {
        return `<circle cx="${80 + Math.round(r() * 480)}" cy="${60 + Math.round(r() * 280)}" r="${30 + Math.round(r() * 50)}" fill="#8A949B" opacity="0.35"/>`
      }).join('')
      return `${base}${blobs}`
    }
  }
}

/** Builds a clean SVG data URL photo. Same inputs always give the same image. */
export function createSamplePhotoDataUrl(scene: SampleScene, seed = 'sample', repaired = false): string {
  const r = rng(`${scene}:${seed}:${repaired ? 'after' : 'before'}`)
  const label = repaired ? 'SESUDAH' : 'SEBELUM'
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" role="img" aria-label="Foto contoh ${label}">` +
    sceneBody(scene, repaired, r) +
    `<rect x="16" y="16" width="112" height="30" rx="15" fill="rgba(15,23,42,0.72)"/>` +
    `<text x="72" y="36" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="14" font-weight="600" fill="#FFFFFF">${label}</text>` +
    `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function sceneForKey(key: string): SampleScene {
  if (key.includes('0142')) return 'roof'
  if (key.includes('0138') || key.includes('0104') || key.includes('0093')) return 'seep'
  if (key.includes('0119') || key.includes('0131')) return 'crack'
  if (key.includes('0089') || key.includes('duplicate')) return 'paint'
  return 'generic'
}

/**
 * Resolves a stored photo URL to a real site-inspection photograph in `public/photos/`.
 * `seed://photos/<key>` URLs from the core seed map to realistic before/after photos.
 */
export function resolvePhotoSrc(photoUrl: string): string {
  if (!photoUrl.startsWith('seed://photos/')) return photoUrl
  const key = photoUrl.slice('seed://photos/'.length).toLowerCase()
  return getRealSamplePhotoUrl(sceneForKey(key), key.endsWith('-after'))
}

/** Camera fallback: returns a real sample photograph with a computed 64-bit dHash. */
export async function createSampleCapture(scene: SampleScene, capturedAt: number): Promise<CapturedPhotoFingerprint> {
  return computePhotoFingerprint(getRealSamplePhotoUrl(scene, false), capturedAt)
}
