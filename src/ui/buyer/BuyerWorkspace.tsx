import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppEvent, AppState } from '../../core/types'
import { getEffectiveNow } from '../../core/selectors'
import type { ToastDraft } from '../shell/notifications'
import './buyer.css'
import { BuyerHeader } from './BuyerHeader'
import { FloatingTabBar } from './FloatingTabBar'
import type { BuyerTab } from './FloatingTabBar'
import { PasporTab } from './PasporTab'
import { ProfileBastTab } from './ProfileBastTab'
import { ReportFlow } from './ReportFlow'
import { SipetrukSheet } from './SipetrukSheet'
import { TicketTimeline } from './TicketTimeline'

interface Props {
  state: AppState
  /** Real `Date.now()` from the shell clock. */
  now: number
  /** Dispatches an event and returns the resulting state. */
  onEvent: (event: AppEvent) => AppState
  onCopySipetruk: (id: string) => void
  onToast: (toast: ToastDraft) => void
}

const TAB_META: Record<BuyerTab, { title: string; subtitle: string }> = {
  paspor: { title: 'Paspor Rumah', subtitle: 'Masa retensi dan denah cacat unit Anda' },
  lapor: { title: 'Lapor Cacat', subtitle: 'Tiga langkah: foto, lokasi, kirim' },
  tiket: { title: 'Tiket Saya', subtitle: 'Pantau perbaikan dan verifikasi dua arah' },
  profil: { title: 'Profil & BAST', subtitle: 'Kontrak serah terima dan cakupan garansi' },
}

function Panel({ tab, active, children }: { tab: BuyerTab; active: BuyerTab; children: ReactNode }) {
  return (
    <div
      role="tabpanel"
      id={`panel-${tab}`}
      aria-labelledby={`tab-${tab}`}
      hidden={tab !== active}
      className={tab === active ? 'buyer-fade-up' : undefined}
    >
      {children}
    </div>
  )
}

/**
 * Buyer PWA: a full-width mobile view that becomes a centered 430px phone viewport on wide screens.
 * The report flow stays mounted across tabs so a half-finished report is never lost.
 */
export function BuyerWorkspace({ state, now, onEvent, onCopySipetruk, onToast }: Props) {
  const [tab, setTab] = useState<BuyerTab>('paspor')
  const [scanOpen, setScanOpen] = useState(false)
  const [focusTicket, setFocusTicket] = useState<{ id: string; nonce: number } | null>(null)
  const effectiveNow = getEffectiveNow(state, now)

  const changeTab = useCallback((next: BuyerTab) => {
    setTab(next)
    window.scrollTo({ top: 0 })
  }, [])

  const openTicket = useCallback((id: string) => {
    setFocusTicket((cur) => ({ id, nonce: (cur?.nonce ?? 0) + 1 }))
    setTab('tiket')
    window.scrollTo({ top: 0 })
  }, [])

  const awaiting = state.tickets.filter(
    (t) => t.sipetrukId === state.activeSipetrukId && t.status === 'AWAITING_BUYER_CONFIRMATION',
  ).length

  const meta = TAB_META[tab]

  return (
    <div className="buyer-root relative mx-auto min-h-dvh w-full max-w-[430px] bg-canvas md:shadow-[0_0_0_1px_rgba(15,23,42,0.1),0_30px_80px_-24px_rgba(15,23,42,0.4)]">
      <BuyerHeader
        title={meta.title}
        subtitle={meta.subtitle}
        isOffline={state.isOffline}
        offlineQueueCount={state.offlineQueue.length}
        onOpenScan={() => setScanOpen(true)}
      />

      <main className="px-4 pb-[calc(208px+env(safe-area-inset-bottom))] md:pb-[calc(112px+env(safe-area-inset-bottom))]">
        <Panel tab="paspor" active={tab}>
          {tab === 'paspor' && (
            <PasporTab state={state} effectiveNow={effectiveNow} onCopy={onCopySipetruk} onOpenTicket={openTicket} />
          )}
        </Panel>
        <Panel tab="lapor" active={tab}>
          <ReportFlow
            state={state}
            now={now}
            onEvent={onEvent}
            onSubmitted={() => changeTab('tiket')}
          />
        </Panel>
        <Panel tab="tiket" active={tab}>
          {tab === 'tiket' && (
            <TicketTimeline state={state} effectiveNow={effectiveNow} onEvent={onEvent} onToast={onToast} focus={focusTicket} />
          )}
        </Panel>
        <Panel tab="profil" active={tab}>
          {tab === 'profil' && <ProfileBastTab state={state} effectiveNow={effectiveNow} />}
        </Panel>
      </main>

      <FloatingTabBar active={tab} onChange={changeTab} ticketBadge={awaiting} />
      <SipetrukSheet open={scanOpen} state={state} onClose={() => setScanOpen(false)} onEvent={onEvent} />
    </div>
  )
}
