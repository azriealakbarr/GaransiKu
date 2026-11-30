import type { FloorplanPin } from '../../core/types'

/** A room rectangle in percent of the square floorplan canvas (0..100). */
export interface FloorplanRoom {
  id: string
  /** Name stored on tickets (`DefectTicket.room`). */
  label: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * Rumah Subsidi Tipe 36/60. The front of the house is the top edge of the canvas.
 * Seed ticket pins fall inside these rectangles (Ruang Utama, Kamar Depan, Kamar Mandi).
 */
export const FLOORPLAN_ROOMS: readonly FloorplanRoom[] = [
  { id: 'kamar-depan', label: 'Kamar Depan', x: 4, y: 6, w: 34, h: 44 },
  { id: 'ruang-utama', label: 'Ruang Utama', x: 38, y: 6, w: 58, h: 44 },
  { id: 'kamar-belakang', label: 'Kamar Belakang', x: 4, y: 50, w: 34, h: 44 },
  { id: 'dapur', label: 'Dapur/Belakang', x: 38, y: 50, w: 34, h: 44 },
  { id: 'kamar-mandi', label: 'Kamar Mandi', x: 72, y: 50, w: 24, h: 44 },
]

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, value))
}

export function roundPct(value: number): number {
  return Math.round(clampPct(value) * 10) / 10
}

/** Returns the room containing the point. Points on the outer wall snap to the nearest room. */
export function roomAt(xPct: number, yPct: number): FloorplanRoom {
  const x = clampPct(xPct)
  const y = clampPct(yPct)
  const inside = FLOORPLAN_ROOMS.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
  if (inside) return inside
  let best = FLOORPLAN_ROOMS[0]
  let bestDist = Number.POSITIVE_INFINITY
  for (const r of FLOORPLAN_ROOMS) {
    const cx = Math.min(r.x + r.w, Math.max(r.x, x))
    const cy = Math.min(r.y + r.h, Math.max(r.y, y))
    const d = (cx - x) ** 2 + (cy - y) ** 2
    if (d < bestDist) {
      bestDist = d
      best = r
    }
  }
  return best
}

export function findRoomByLabel(label: string): FloorplanRoom | undefined {
  return FLOORPLAN_ROOMS.find((r) => r.label === label)
}

export function roomCenter(room: FloorplanRoom): FloorplanPin {
  return { xPct: roundPct(room.x + room.w / 2), yPct: roundPct(room.y + room.h / 2) }
}
