import { QrCode, WifiOff } from 'lucide-react'

interface Props {
  title: string
  subtitle: string
  offlineQueueCount: number
  isOffline: boolean
  onOpenScan: () => void
}

/**
 * Yellow Carbon-Copy Printed Form Header ("LEMBAR 3: KUNING - PEGANGAN PEMBELI").
 */
export function BuyerHeader({ title, subtitle, offlineQueueCount, isOffline, onOpenScan }: Props) {
  const showStatus = isOffline || offlineQueueCount > 0

  return (
    <div className="border-b-2 border-[#78350F] bg-[#FDE68A]">
      <div className="flex items-center justify-between gap-2 border-b border-[#78350F]/30 px-4 py-1.5">
        <span className="font-mono text-[10px] font-extrabold tracking-widest text-[#78350F] uppercase">
          TEMBUSAN LEMBAR 3 (KUNING) • ARSIP PEMBELI MBR
        </span>
        <span className="font-mono text-[10px] font-bold text-[#78350F]">SERI FLPP-2026</span>
      </div>

      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <div>
          <h1 className="text-[24px] leading-tight font-extrabold tracking-tight text-[#1C1917]">
            {title}
          </h1>
          <p className="mt-0.5 text-[13px] font-medium text-[#44403C]">{subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onOpenScan}
          aria-label="Buka Scan QR atau Input ID Konstruksi SiPetruk"
          className="pressable flex h-11 shrink-0 items-center gap-1.5 rounded-[3px] border-2 border-[#1C1917] bg-[#FCFBF8] px-2.5 font-mono text-[11px] font-extrabold text-[#1C1917] shadow-[2px_2px_0_#1C1917]"
        >
          <QrCode size={18} aria-hidden />
          <span>CARI ID</span>
        </button>
      </div>

      {showStatus && (
        <div className="border-t border-dashed border-[#78350F]/50 bg-[#FEF3C7] px-4 py-2">
          <span
            role="status"
            className="inline-flex items-center gap-1.5 font-mono text-[11.5px] font-extrabold text-[#9A3412] tabular-nums"
          >
            <WifiOff size={14} aria-hidden />
            {isOffline
              ? `MODE OFFLINE • ${offlineQueueCount} BERKAS ANTRE DI PERANGKAT`
              : `${offlineQueueCount} BERKAS MENUNGGU SINKRONISASI`}
          </span>
        </div>
      )}
    </div>
  )
}
