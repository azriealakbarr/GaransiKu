import { useState } from 'react'
import { Check, ScanLine, Search } from 'lucide-react'
import type { AppEvent, AppState } from '../../core/types'
import { getActiveUnit } from '../../core/selectors'
import { Sheet } from './Sheet'

interface Props {
  open: boolean
  state: AppState
  onClose: () => void
  onEvent: (event: AppEvent) => AppState
}

/** `Scan QR / Input ID Konstruksi SiPetruk` sheet with the active unit and its neighbors. */
export function SipetrukSheet({ open, state, onClose, onEvent }: Props) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const active = getActiveUnit(state)
  const neighbors = state.units.filter((u) => active && u.projectName === active.projectName)

  const select = (id: string): boolean => {
    const next = onEvent({ type: 'SELECT_UNIT_BY_SIPETRUK', sipetrukId: id })
    return next.activeSipetrukId.toUpperCase() === id.trim().toUpperCase()
  }

  const submit = () => {
    const id = value.trim()
    if (!id) {
      setError('Masukkan ID Konstruksi SiPetruk terlebih dahulu.')
      return
    }
    if (select(id)) {
      setError(null)
      setValue('')
      onClose()
    } else {
      setError(`ID ${id.toUpperCase()} tidak ditemukan. Periksa kembali ID pada BAST Anda.`)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Scan QR / Input ID Konstruksi SiPetruk">
      <div className="flex flex-col gap-4 pb-1">
        <div
          className="relative flex aspect-[16/9] w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[3px] border-2 border-[#1C1917] bg-[#F5F1E6]"
          role="img"
          aria-label="Bingkai pemindai stiker QR BAST"
        >
          {(['top-3 left-3 border-t-[3px] border-l-[3px]', 'top-3 right-3 border-t-[3px] border-r-[3px]', 'bottom-3 left-3 border-b-[3px] border-l-[3px]', 'bottom-3 right-3 border-b-[3px] border-r-[3px]'] as const).map((c) => (
            <span key={c} aria-hidden className={`absolute h-7 w-7 border-[#1C1917] ${c}`} />
          ))}
          <ScanLine size={40} className="text-[#14284B]" aria-hidden />
          <span className="masking-tape px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold">
            ARAHKAN KE STIKER QR PLAT RUMAH SUBSIDI
          </span>
        </div>
        <p className="text-[13px] leading-snug text-ink-secondary">
          Pemindaian kamera belum aktif pada versi prototipe ini. Ketik ID Konstruksi SiPetruk dari BAST, atau pilih unit di bawah.
        </p>

        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <label htmlFor="sipetruk-input" className="text-[13px] font-semibold text-ink-primary">
            ID Konstruksi SiPetruk
          </label>
          <div className="flex gap-2">
            <input
              id="sipetruk-input"
              data-autofocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                setError(null)
              }}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="SPK-2026-JB-04819"
              aria-invalid={error !== null}
              aria-describedby={error ? 'sipetruk-error' : undefined}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-900/15 bg-white px-3 font-mono text-[16px] text-ink-primary placeholder:text-slate-500"
            />
            <button type="submit" className="btn-swift-primary flex min-h-11 items-center gap-1.5 px-4 text-[15px] font-bold">
              <Search size={17} aria-hidden />
              Cari
            </button>
          </div>
          {error && (
            <p id="sipetruk-error" role="alert" className="text-[13px] font-semibold" style={{ color: '#D70015' }}>
              {error}
            </p>
          )}
        </form>

        <div>
          <h3 className="mb-1.5 text-[13px] font-bold tracking-wide text-ink-secondary uppercase">Unit di klaster ini</h3>
          <ul className="overflow-hidden rounded-2xl bg-white" style={{ boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.08)' }}>
            {neighbors.map((u, i) => {
              const isActive = u.sipetrukId === state.activeSipetrukId
              return (
                <li key={u.sipetrukId} className="relative">
                  {i > 0 && <span aria-hidden className="absolute top-0 right-0 left-4 h-px bg-slate-900/10" />}
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      if (!isActive) select(u.sipetrukId)
                      onClose()
                    }}
                    className="pressable flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-[14px] font-bold text-ink-primary">{u.sipetrukId}</span>
                      <span className="block text-[12px] text-ink-secondary">{`${u.address}, Tipe ${u.unitType}${isActive ? ' (unit aktif)' : ' (unit tetangga)'}`}</span>
                    </span>
                    {isActive && <Check size={20} strokeWidth={3} style={{ color: '#0F766E' }} aria-label="Unit aktif" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </Sheet>
  )
}
