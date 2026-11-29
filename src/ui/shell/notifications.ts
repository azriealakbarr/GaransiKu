import { DAY_MS } from '../../core/types'
import type { AppEvent, AppState } from '../../core/types'

export type ToastTone = 'info' | 'success' | 'warning' | 'alert'

export interface ToastMessage {
  id: number
  text: string
  tone: ToastTone
}

export interface ToastDraft {
  text: string
  tone: ToastTone
}

/**
 * Maps an applied event to the toast the user should see, or `null` for no toast.
 * Pure, so it can be tested without React.
 */
export function describeTransition(event: AppEvent, prev: AppState, next: AppState): ToastDraft | null {
  const queued = next.offlineQueue.length
  const newTickets = next.tickets.slice(prev.tickets.length)

  switch (event.type) {
    case 'SET_OFFLINE_MODE':
      if (prev.isOffline === next.isOffline) return null
      return next.isOffline
        ? { text: `Offline \u2022 ${queued} laporan antre di perangkat`, tone: 'warning' }
        : { text: 'Kembali online', tone: 'success' }

    case 'SYNC_OFFLINE_QUEUE': {
      const moved = prev.offlineQueue.length - next.offlineQueue.length
      if (moved <= 0) return null
      return { text: `Sinkron \u2022 ${moved} laporan antre menjadi tiket`, tone: 'success' }
    }

    case 'SUBMIT_DEFECT':
      if (queued > prev.offlineQueue.length) {
        return { text: `Offline \u2022 ${queued} laporan antre di perangkat`, tone: 'warning' }
      }
      if (newTickets.length > 0) {
        return { text: `Laporan terkirim \u2022 ${newTickets[0].id}`, tone: 'success' }
      }
      return { text: 'Laporan ditolak \u2022 di luar masa garansi', tone: 'alert' }

    case 'SIMULATE_DUPLICATE_REPORT': {
      const ticket = newTickets[0]
      if (!ticket) return { text: 'Simulasi gagal \u2022 masa garansi unit sudah berakhir', tone: 'alert' }
      const v = ticket.beforePhoto.verification
      return v.status === 'DUPLICATE_SUSPECTED'
        ? { text: `Terindikasi duplikat \u2022 Kemiripan ${v.similarityPct}% dengan Tiket ${v.matchedTicketId ?? '-'}`, tone: 'alert' }
        : { text: `Foto terverifikasi asli \u2022 ${ticket.id}`, tone: 'success' }
    }

    case 'FAST_FORWARD': {
      if (next.clockOffsetMs === prev.clockOffsetMs) return null
      const days = Math.round((next.clockOffsetMs - prev.clockOffsetMs) / DAY_MS)
      return { text: `Waktu simulasi maju ${days} hari`, tone: 'info' }
    }

    case 'RESET_DEMO':
      return { text: 'Demo direset ke data awal', tone: 'info' }

    case 'SUBMIT_REPAIR_PROOF':
      return next === prev ? null : { text: 'Bukti perbaikan terkirim, menunggu konfirmasi pembeli', tone: 'success' }

    case 'BUYER_CONFIRM_RESOLVE':
      return next === prev ? null : { text: 'Tiket diterima dan ditutup', tone: 'success' }

    default:
      return null
  }
}
