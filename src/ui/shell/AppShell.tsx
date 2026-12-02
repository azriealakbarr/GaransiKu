import { useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, CalendarClock, HardHat, Landmark, RotateCcw, Smartphone, WifiOff } from 'lucide-react'
import { getBtnEarlyWarnings, getEffectiveNow } from '../../core/selectors'
import { DAY_MS } from '../../core/types'
import type { AppEvent, AppState, Role } from '../../core/types'
import { formatDate } from '../buyer/format'
import { DemoControlBar } from './DemoControlBar'
import { DynamicIslandToast } from './DynamicIslandToast'
import type { ToastMessage } from './notifications'

interface Props {
  state: AppState
  now: number
  toast: ToastMessage | null
  onDismissToast: () => void
  onEvent: (event: AppEvent) => void
  onBackToLanding: () => void
  children: ReactNode
  buyerSelfMain?: boolean
}

const ROLE_COPY_THEME: Record<
  Role,
  {
    deskBg: string
    tabBg: string
    tabActiveBg: string
    tabBorder: string
    tabInk: string
    copyCode: string
    label: string
  }
> = {
  BUYER: {
    deskBg: 'bg-[#E5DEC9]',
    tabBg: 'bg-[#FEF9E7]',
    tabActiveBg: 'bg-[#FDE68A]',
    tabBorder: 'border-[#78350F]',
    tabInk: 'text-[#1C1917]',
    copyCode: 'LEMBAR 3 KUNING',
    label: 'Pembeli MBR',
  },
  DEVELOPER: {
    deskBg: 'bg-[#E8DCE0]',
    tabBg: 'bg-[#FFF5F7]',
    tabActiveBg: 'bg-[#FADCE4]',
    tabBorder: 'border-[#881337]',
    tabInk: 'text-[#1C1917]',
    copyCode: 'LEMBAR 2 MERAH MUDA',
    label: 'Developer Mitra',
  },
  BTN: {
    deskBg: 'bg-[#E4DDD0]',
    tabBg: 'bg-[#F5F3EE]',
    tabActiveBg: 'bg-[#FCFBF8]',
    tabBorder: 'border-[#1C1917]',
    tabInk: 'text-[#1C1917]',
    copyCode: 'LEMBAR 1 PUTIH ASLI',
    label: 'Arsip Bank BTN',
  },
}

export function AppShell({
  state,
  now,
  toast,
  onDismissToast,
  onEvent,
  onBackToLanding,
  children,
  buyerSelfMain = false,
}: Props) {
  const [hiddenForScreenshot, setHiddenForScreenshot] = useState(false)

  const effectiveNow = getEffectiveNow(state, now)
  const offsetDays = Math.round(state.clockOffsetMs / DAY_MS)
  const openP1 = state.tickets.filter((t) => t.severity === 'CRITICAL' && t.status !== 'RESOLVED').length
  const warningsCount = getBtnEarlyWarnings(state, now).length
  const awaitingBuyer = state.tickets.filter(
    (t) => t.sipetrukId === state.activeSipetrukId && t.status === 'AWAITING_BUYER_CONFIRMATION',
  ).length

  const badges: Record<Role, number> = {
    BUYER: awaitingBuyer,
    DEVELOPER: openP1,
    BTN: warningsCount,
  }

  const currentTheme = ROLE_COPY_THEME[state.activeRole]

  return (
    <div className={`flex min-h-dvh flex-col font-sans text-ink-primary ${currentTheme.deskBg}`}>
      <DynamicIslandToast toast={toast} onDismiss={onDismissToast} />

      {/* Top Triplicate Binder Folder Header */}
      <header className="border-b-2 border-[#1C1917] bg-[#292524] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-2.5 pb-2 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToLanding}
              className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-[3px] border border-[#D6D3D1] bg-[#44403C] px-3 py-1.5 font-mono text-[12px] font-bold text-white hover:bg-[#57534E]"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Tutup Berkas (Ke Beranda)</span>
            </button>
          </div>

          {/* Physical Triplicate Carbon-Copy Folder Tabs */}
          <nav aria-label="Pilih lembar karbon peran" className="flex flex-wrap items-center gap-1.5">
            {(['BUYER', 'DEVELOPER', 'BTN'] as const).map((role) => {
              const active = state.activeRole === role
              const cfg = ROLE_COPY_THEME[role]
              const count = badges[role]

              return (
                <button
                  key={role}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onEvent({ type: 'SET_ACTIVE_ROLE', role })}
                  className={`pressable inline-flex min-h-11 items-center gap-2 rounded-[3px] border-2 px-3 py-1.5 text-left transition-all ${
                    active
                      ? `${cfg.tabActiveBg} ${cfg.tabBorder} ${cfg.tabInk} shadow-[2px_2px_0_#000000]`
                      : 'border-white/25 bg-[#3F3A36] text-[#E7E5E4] hover:bg-[#524C47]'
                  }`}
                >
                  {role === 'BUYER' && <Smartphone size={15} aria-hidden="true" />}
                  {role === 'DEVELOPER' && <HardHat size={15} aria-hidden="true" />}
                  {role === 'BTN' && <Landmark size={15} aria-hidden="true" />}
                  <span className="leading-tight">
                    <span className="block font-mono text-[9.5px] font-extrabold tracking-wider uppercase">
                      {cfg.copyCode}
                    </span>
                    <span className="block text-[12.5px] font-extrabold">{cfg.label}</span>
                  </span>
                  {count > 0 && (
                    <span
                      className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums ${
                        active ? 'bg-[#1C1917] text-white' : 'bg-white/20 text-white'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Date Stamp & Offset Status */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]">
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-[3px] border border-white/25 bg-[#1C1917] px-2.5 py-1 font-bold text-[#FDE68A] tabular-nums">
              <CalendarClock size={14} aria-hidden="true" />
              {formatDate(effectiveNow)}
            </span>

            {offsetDays > 0 && (
              <button
                type="button"
                onClick={() => onEvent({ type: 'RESET_DEMO' })}
                title="Klik untuk reset tanggal kembali ke hari ini"
                className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-[3px] border border-[#FDE68A] bg-[#9A3412] px-2.5 py-1 font-bold text-white tabular-nums"
              >
                <span>{`+${offsetDays} HARI`}</span>
                <RotateCcw size={13} aria-hidden="true" />
              </button>
            )}

            {state.isOffline && (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-[3px] border border-[#FDE68A] bg-[#78350F] px-2.5 py-1 font-bold text-[#FEF3C7] tabular-nums">
                <WifiOff size={13} aria-hidden="true" />
                {`OFFLINE (${state.offlineQueue.length})`}
              </span>
            )}
          </div>
        </div>
      </header>

      <DemoControlBar
        state={state}
        onEvent={onEvent}
        hiddenForScreenshot={hiddenForScreenshot}
        onToggleScreenshotMode={() => setHiddenForScreenshot((v) => !v)}
      />

      {buyerSelfMain ? (
        <div className="flex-1 md:py-6">{children}</div>
      ) : (
        <main className="flex-1 pb-16">{children}</main>
      )}

      <footer className="border-t-2 border-[#1C1917] bg-[#FCFBF8] py-3 text-center font-mono text-[11px] font-bold text-ink-secondary">
        BERKAS SIMULASI RANGKAP TIGA GARANSIKU • PUTIH (BANK BTN) • MERAH MUDA (PENGEMBANG) • KUNING (PEMBELI)
      </footer>
    </div>
  )
}
