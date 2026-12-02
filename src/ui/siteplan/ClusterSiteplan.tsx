import { useId } from 'react'
import type { DefectTicket, UnitPassport } from '../../core/types'

/**
 * Brochure-style cluster siteplan. Four blocks (A-D) of 16 kavling each, two rows
 * back to back along the roads. Monitored units are drawn from real state; every other
 * plot is illustration and is labelled as such in the legend.
 */

export type PlotStatus = 'CRITICAL' | 'ACTIVE' | 'CLEAR'

export interface PlotUnit {
  unit: UnitPassport
  status: PlotStatus
  openCount: number
}

const BLOCKS = ['A', 'B', 'C', 'D'] as const
type BlockId = (typeof BLOCKS)[number]

const PLOT_W = 30
const PLOT_H = 46
const PER_ROW = 8

const BLOCK_ORIGIN: Record<BlockId, { x: number; y: number }> = {
  A: { x: 46, y: 40 },
  B: { x: 46, y: 216 },
  C: { x: 336, y: 40 },
  D: { x: 336, y: 216 },
}

export function parsePlot(address: string): { block: BlockId; no: number } | null {
  const m = /Blok\s+([A-D])-(\d+)/i.exec(address)
  if (!m) return null
  const no = Number(m[2])
  if (no < 1 || no > PER_ROW * 2) return null
  return { block: m[1].toUpperCase() as BlockId, no }
}

export function plotStatusFor(unit: UnitPassport, tickets: readonly DefectTicket[]): PlotUnit {
  const mine = tickets.filter((t) => t.sipetrukId === unit.sipetrukId && t.status !== 'RESOLVED')
  const critical = mine.some((t) => t.severity === 'CRITICAL')
  return { unit, status: critical ? 'CRITICAL' : mine.length > 0 ? 'ACTIVE' : 'CLEAR', openCount: mine.length }
}

function plotRect(block: BlockId, no: number) {
  const o = BLOCK_ORIGIN[block]
  const row = no <= PER_ROW ? 0 : 1
  const col = (no - 1) % PER_ROW
  return { x: o.x + col * PLOT_W, y: o.y + row * PLOT_H, w: PLOT_W, h: PLOT_H }
}

export const PLOT_LABEL: Record<PlotStatus, string> = {
  CRITICAL: 'Ada cacat Kritis P1 terbuka',
  ACTIVE: 'Ada tiket aktif',
  CLEAR: 'Terpantau, tanpa tiket aktif',
}

interface Props {
  title: string
  plots: readonly PlotUnit[]
  /** SiPetruk ID of the buyer's own unit, tagged "Unit Anda". */
  highlightId?: string | null
  onSelect?: (unit: UnitPassport) => void
  /** Road name printed on the main road. */
  roadName?: string
  /** Extra passport facts printed on the "Unit Anda" tag, e.g. `74/100 HARI · 3 PIN`. */
  highlightNote?: string
  /** `full` shows all four blocks; `west` crops to blocks A and B for narrow screens. */
  crop?: 'full' | 'west'
  className?: string
}

export function ClusterSiteplan({ title, plots, highlightId, onSelect, roadName = 'Jl. Utama Klaster', highlightNote, crop = 'full', className }: Props) {
  const uid = useId().replace(/:/g, '')
  const byKey = new Map<string, PlotUnit>()
  for (const p of plots) {
    const pos = parsePlot(p.unit.address)
    if (pos) byKey.set(`${pos.block}-${pos.no}`, p)
  }
  const highlight = plots.find((p) => p.unit.sipetrukId === highlightId) ?? null
  const hPos = highlight ? parsePlot(highlight.unit.address) : null
  const hRect = hPos ? plotRect(hPos.block, hPos.no) : null
  const tagText = hPos
    ? `UNIT ANDA ${hPos.block}-${String(hPos.no).padStart(2, '0')}${highlightNote ? ` \u00B7 ${highlightNote}` : ''}`
    : ''
  const tagW = Math.round(tagText.length * 6.2 + 16)
  const viewW = crop === 'west' ? 330 : 640
  const tagX = hRect ? Math.min(viewW - tagW - 4, Math.max(4, hRect.x + hRect.w / 2 - tagW / 2)) : 0

  return (
    <svg
      viewBox={crop === 'west' ? '0 0 330 380' : '0 0 640 380'}
      role="group"
      aria-label={title}
      className={className}
      style={{ display: 'block', width: '100%', height: 'auto' }}
    >
      <defs>
        <pattern id={`dots-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.1" fill="#0057FF" opacity="0.35" />
        </pattern>
        <pattern id={`hatch-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#FFFFFF" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#0057FF" strokeWidth="2.4" />
        </pattern>
      </defs>

      {/* Paper and roads */}
      <rect width="640" height="380" fill="#F3F6FD" />
      <rect x="0" y="146" width="640" height="54" fill="#FFFFFF" />
      <line x1="0" y1="146" x2="640" y2="146" stroke="#8AABFF" strokeWidth="1" />
      <line x1="0" y1="200" x2="640" y2="200" stroke="#8AABFF" strokeWidth="1" />
      <line x1="0" y1="173" x2="640" y2="173" stroke="#B9CDFF" strokeWidth="1" strokeDasharray="10 8" />
      <rect x="290" y="0" width="34" height="380" fill="#FFFFFF" />
      <line x1="290" y1="0" x2="290" y2="380" stroke="#8AABFF" strokeWidth="1" />
      <line x1="324" y1="0" x2="324" y2="380" stroke="#8AABFF" strokeWidth="1" />
      <rect x="0" y="330" width="640" height="26" fill="#FFFFFF" />
      <line x1="0" y1="330" x2="640" y2="330" stroke="#8AABFF" strokeWidth="1" />
      <line x1="0" y1="356" x2="640" y2="356" stroke="#8AABFF" strokeWidth="1" />
      <text x="96" y="177" fontFamily="Barlow Condensed, sans-serif" fontWeight="600" fontSize="12" letterSpacing="2" fill="#5D6E99">
        {roadName.toUpperCase()}
      </text>
      <text x="307" y="120" fontFamily="Barlow Condensed, sans-serif" fontWeight="600" fontSize="10" letterSpacing="1.5" fill="#5D6E99" transform="rotate(-90 307 120)">
        JL. TAMAN
      </text>

      {/* Park and public facility */}
      <rect x="590" y="40" width="40" height="92" fill={`url(#dots-${uid})`} stroke="#0057FF" strokeWidth="1" />
      <text x="610" y="90" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="10" fill="#0047D1" transform="rotate(-90 610 90)">
        TAMAN RTH
      </text>
      <rect x="590" y="216" width="40" height="92" fill="#FFFFFF" stroke="#0A1E52" strokeWidth="1" />
      <text x="610" y="266" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="10" fill="#0A1E52" transform="rotate(-90 610 266)">
        FASUM MUSALA
      </text>

      {/* Gate */}
      <rect x="4" y="150" width="8" height="46" fill="#0A1E52" />
      <text x="20" y="142" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="10" fill="#0A1E52">
        GERBANG
      </text>

      {/* Plots */}
      {BLOCKS.map((b) => (
        <g key={b}>
          <text
            x={BLOCK_ORIGIN[b].x - 8}
            y={BLOCK_ORIGIN[b].y + PLOT_H + 4}
            textAnchor="end"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="18"
            fill="#0A1E52"
          >
            {b}
          </text>
          {Array.from({ length: PER_ROW * 2 }, (_, i) => {
            const no = i + 1
            const r = plotRect(b, no)
            const p = byKey.get(`${b}-${no}`)
            if (!p) {
              return (
                <g key={no}>
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="#FFFFFF" stroke="#B9CDFF" strokeWidth="1" />
                  <text x={r.x + r.w / 2} y={r.y + r.h / 2 + 3} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#8B9BC2">
                    {String(no).padStart(2, '0')}
                  </text>
                </g>
              )
            }
            const isMine = p.unit.sipetrukId === highlightId
            const fill = isMine || p.status === 'CRITICAL' ? '#E30613' : p.status === 'ACTIVE' ? `url(#hatch-${uid})` : '#E3EBFF'
            const textFill = isMine || p.status === 'CRITICAL' ? '#FFFFFF' : '#0A1E52'
            const label = `${p.unit.address}, ${p.unit.projectName}. ${PLOT_LABEL[p.status]}${p.openCount > 0 ? `, ${p.openCount} tiket terbuka` : ''}.`
            const interactive = Boolean(onSelect)
            return (
              <g
                key={`${no}-${p.status}`}
                className="plot-reprint"
                role={interactive ? 'button' : 'img'}
                tabIndex={interactive ? 0 : undefined}
                aria-label={interactive ? `Buka Paspor ${label}` : label}
                onClick={interactive ? () => onSelect?.(p.unit) : undefined}
                onKeyDown={
                  interactive
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onSelect?.(p.unit)
                        }
                      }
                    : undefined
                }
                style={{ cursor: interactive ? 'pointer' : 'default', outline: 'none' }}
              >
                <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={fill} stroke="#0A1E52" strokeWidth="1.5" />
                <text
                  x={r.x + r.w / 2}
                  y={r.y + r.h / 2 + 3}
                  textAnchor="middle"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                  fontSize="9"
                  fill={textFill}
                  style={{ paintOrder: 'stroke' }}
                  stroke={p.status === 'ACTIVE' && !isMine ? '#FFFFFF' : 'none'}
                  strokeWidth={p.status === 'ACTIVE' && !isMine ? 3 : 0}
                >
                  {String(no).padStart(2, '0')}
                </text>
                {p.status === 'CRITICAL' && (
                  <text
                    x={r.x + r.w / 2}
                    y={r.y + 12}
                    textAnchor="middle"
                    fontFamily="Barlow Condensed, sans-serif"
                    fontWeight="700"
                    fontSize="9"
                    fill="#FFFFFF"
                  >
                    P1
                  </text>
                )}
                <rect className="plot-focus" x={r.x - 3} y={r.y - 3} width={r.w + 6} height={r.h + 6} fill="none" stroke="#0A1E52" strokeWidth="2" />
              </g>
            )
          })}
        </g>
      ))}

      {/* "Unit Anda" tag with leader line, brochure style */}
      {hRect && highlight && (
        <g aria-hidden="true">
          <rect x={hRect.x - 2} y={hRect.y - 2} width={hRect.w + 4} height={hRect.h + 4} fill="none" stroke="#0A1E52" strokeWidth="2.5" />
          <line x1={hRect.x + hRect.w / 2} y1={hRect.y + hRect.h + 2} x2={hRect.x + hRect.w / 2} y2={333} stroke="#0A1E52" strokeWidth="1.5" />
                    <rect x={tagX} y={333} width={tagW} height="20" fill="#0A1E52" />
          <text x={tagX + tagW / 2} y={347} textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="12" letterSpacing="0.6" fill="#FFFFFF">
            {tagText}
          </text>
        </g>
      )}

      {/* North arrow and scale bar */}
      <g transform="translate(608 352)" aria-hidden="true">
        <circle r="12" fill="#FFFFFF" stroke="#0A1E52" strokeWidth="1" />
        <path d="M0 -9 L4 4 L0 1 L-4 4 Z" fill="#0A1E52" />
        <text y="-15" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="9" fill="#0A1E52">
          U
        </text>
      </g>
      <g transform="translate(460 368)" aria-hidden="true">
        <rect width="30" height="4" fill="#0A1E52" />
        <rect x="30" width="30" height="4" fill="#FFFFFF" stroke="#0A1E52" strokeWidth="1" />
        <rect x="60" width="30" height="4" fill="#0A1E52" />
        <text x="0" y="-3" fontFamily="JetBrains Mono, monospace" fontSize="7" fill="#3B4F80">0</text>
        <text x="84" y="-3" fontFamily="JetBrains Mono, monospace" fontSize="7" fill="#3B4F80">30 m</text>
      </g>
    </svg>
  )
}

/** Printed legend key for the siteplan, shared by landing and BTN views. */
export function SiteplanLegend({ className = '', showMine = false }: { className?: string; showMine?: boolean }) {
  const item = 'flex items-center gap-2 text-[13px] leading-tight text-ink-primary'
  const swatch = 'flex h-4 w-6 shrink-0 items-center justify-center border-[1.5px] border-[#0A1E52]'
  return (
    <ul className={`grid gap-1.5 ${className}`} aria-label="Keterangan siteplan">
      {showMine && (
        <li className={item}>
          <span className={`${swatch} border-[2.5px]`} style={{ background: '#E30613' }} aria-hidden="true" />
          Unit Anda (bertanda label biru tua)
        </li>
      )}
      <li className={item}>
        <span className={`${swatch} font-display text-[9px] font-bold text-white`} style={{ background: '#E30613' }} aria-hidden="true">
          P1
        </span>
        Kritis P1 terbuka
      </li>
      <li className={item}>
        <span className={`${swatch} hatch-blue bg-white`} aria-hidden="true" />
        Tiket aktif (P2/P3, menunggu konfirmasi)
      </li>
      <li className={item}>
        <span className={swatch} style={{ background: '#E3EBFF' }} aria-hidden="true" />
        Terpantau, tanpa tiket aktif
      </li>
      <li className={item}>
        <span className="h-4 w-6 shrink-0 border border-[#B9CDFF] bg-white" aria-hidden="true" />
        Kavling lain (ilustrasi)
      </li>
    </ul>
  )
}
