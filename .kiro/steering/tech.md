# Tech Rules: GaransiKu MVP

## Stack (tetap, jangan tambah library luar tanpa izin)
- **Vite + React 19 + TypeScript** (`strict: true`, dilarang menggunakan `any` atau `@ts-ignore`)
- **Tailwind CSS v4** (`@tailwindcss/vite`) yang mengimpor `src/styles/global.css` (berisi `@theme` token warna/font serta kelas material SwiftUI `.glass-ultra-thin`, `.glass-regular`, `.card-swift`, `.btn-swift-primary`, `.btn-swift-accent`, `.btn-swift-tinted`, `.card-paspor-wallet`, `.pressable`)
- **Ikon & Grafis:** `lucide-react` hanya untuk ikon fungsional yang relevan dengan konteks konstruksi/inspeksi + **inline SVG murni** untuk Denah Rumah Tipe 36/60 interaktif, *sparkline* KPI, dan *circular gauge* Skor Mutu Developer
- **Pengujian:** `vitest` untuk *unit test* dan `fast-check` untuk *property-based sequence tests*
- **Deployment & Penyimpanan:** *Static web app* (siap deploy ke Vercel/Netlify tanpa backend eksternal). Persistensi state di `localStorage` dan antrean *offline* di `IndexedDB` (dengan *fallback* aman ke `localStorage`), seluruh operasi baca/tulis wajib dibungkus `try/catch`

## Arsitektur Direktori
Seluruh logika bisnis masa garansi, SLA, deteksi duplikat foto, antrean *offline*, dan *scoring* risiko BTN wajib berada di *pure core* yang terpisah penuh dari React maupun DOM.

```text
src/
  core/              pure TypeScript, DILARANG import dari react, window, document, localStorage, indexedDB
    types.ts           Tipe domain: UnitPassport, DefectTicket, PhotoFingerprint, FloorplanPin, AppState, AppEvent
    initial.ts         createInitialState(now) berisi seed data realistis perumahan subsidi mitra BTN
    verification.ts    Fungsi murni Hamming similarity 64-bit, anti-duplikat foto, dan klasifikasi keparahan cacat
    reducer.ts         reduce(state, event, now) -> AppState
    selectors.ts       getEffectiveNow, getWarrantyStatus, getTicketSlaStatus, getDeveloperScorecards, getBtnEarlyWarnings
    *.test.ts          Unit test + property-based test (fast-check)
  effects/           timer re-render, penyimpanan localStorage/IndexedDB, ekstraksi dHash 64-bit via <canvas>, clipboard
  ui/
    shell/             AppShell, RoleSwitcher, DemoControlBar, DynamicIslandToast, CollapsibleHeader
    buyer/             PasporWalletCard, FloorplanCanvas, DefectPinSheet, ReportFlowSheet, TicketTimeline, BeforeAfterSlider
    developer/         DevSidebar, KpiBentoGrid, SlidingSegmentedControl, TicketList, TicketInspectorDrawer
    btn/               BtnExecutiveHeader, EarlyWarningBanner, ProjectQualityGrid, DeveloperScorecardCard
  styles/
    global.css         Salinan persis token @theme dan kelas taktil/glass SwiftUI
```

## Hard Rules (wajib dipatuhi di setiap tahap)
1. **Waktu selalu di-inject (`now: number`).** Fungsi di dalam `src/core` menerima `now: number` (epoch ms nyata) sebagai argumen. Dilarang memanggil `Date.now()` atau `new Date()` tanpa argumen di dalam `src/core`.
2. **Hitung mundur berbasis selisih timestamp.** Sisa hari retensi BAST dan sisa waktu SLA selalu dihitung dari `effectiveNow = now + state.clockOffsetMs`, tidak pernah dikurangi manual dengan *counter* `setInterval`. `setInterval` di `src/effects` hanya memicu *re-render* UI.
3. **Offset waktu simulasi berada di state (`clockOffsetMs`).** `AppState.clockOffsetMs` dimulai dari `0`. Event `FAST_FORWARD` menambahkan `deltaMs` positif (misalnya `+7 hari` atau `+30 hari`) ke `clockOffsetMs`. Event `RESET_DEMO` mengembalikan seluruh state ke `createInitialState(now)`.
4. **Penutupan tiket wajib dua arah.** Developer tidak pernah bisa mengubah status tiket langsung ke `RESOLVED`. Event `SUBMIT_REPAIR_PROOF` hanya mengubah status tiket ke `AWAITING_BUYER_CONFIRMATION`. Hanya event `BUYER_CONFIRM_RESOLVE` yang dapat mengubah status menjadi `RESOLVED`.
5. **Validasi masa garansi memakai waktu pengambilan foto (`capturedAt`).** Saat laporan dibuat dalam kondisi *offline*, laporan masuk ke `offlineQueue` lengkap dengan `capturedAt` saat foto diambil. Ketika sinyal kembali (`SYNC_OFFLINE_QUEUE`), kelayakan masa garansi tetap divalidasi menggunakan `capturedAt <= bastSignedAt + retentionDays * DAY_MS`, bukan waktu sinkronisasi, agar hak garansi pembeli tidak hangus akibat kendala sinyal lapangan.
6. **Sidik jari foto deterministik (64-bit dHash).** Di `src/effects`, foto kamera/file diubah ukurannya ke kanvas `9x8` *grayscale* untuk menghasilkan string biner/heksadesimal 64-bit (`hash64`). Di `src/core/verification.ts`, kemiripan dihitung murni dengan jarak Hamming: `similarityPct = Math.round(((64 - hammingDistance) / 64) * 100)`. Kemiripan `>= 85%` terhadap foto tiket lain diberi status `DUPLICATE_SUSPECTED` beserta ID tiket rujukan dan persentase kemiripannya.
7. **Angka wajib `tabular-nums` dan tanpa *em dash*.** Seluruh timer SLA, sisa hari masa retensi, persentase kemiripan foto, dan skor mutu BTN wajib memakai `font-variant-numeric: tabular-nums`. Dilarang menulis karakter *em dash* pada copy UI maupun data *seed*.
8. **Aksesibilitas & Ketahanan UI.** Semua elemen interaktif minimal berukuran sentuh `44x44px`, dapat diakses penuh dengan *keyboard* (`Tab`, `Enter`, `Escape` untuk menutup *sheet*/*drawer*), memenuhi kontras WCAG AA, menghormati `prefers-reduced-motion`, dan menyediakan *empty state* yang jujur saat filter tidak menghasilkan tiket.

## Model State & Aturan Domain (`src/core`)

### Konstanta Waktu & SLA
- `DAY_MS = 86_400_000`
- Durasi SLA berdasarkan tingkat keparahan (`DefectSeverity`):
  - `'CRITICAL'` (Kritis / P1, Struktural & Keselamatan): `3` hari (`3 * DAY_MS`)
  - `'MAJOR'` (Mayor / P2, Fungsional): `7` hari (`7 * DAY_MS`)
  - `'MINOR'` (Minor / P3, Estetika / Finishing): `14` hari (`14 * DAY_MS`)

### Siklus Status Tiket (`TicketStatus`)
- `'OPEN'` -> baru dilaporkan pembeli (atau baru disinkronkan dari `offlineQueue`).
- `'IN_PROGRESS'` -> developer menerima tiket dan menugaskan teknisi/tukang (`START_REPAIR`).
- `'AWAITING_BUYER_CONFIRMATION'` -> developer mengunggah foto bukti perbaikan *After* (`SUBMIT_REPAIR_PROOF`).
- `'REOPENED'` -> pembeli menekan `Ajukan Ulang` pada komparasi *Before/After* (`BUYER_REJECT_REPAIR`). `reopenCount` bertambah `1`, dan batas waktu `slaDeadlineAt` awal **tidak di-reset** (mencegah developer mengulur SLA dengan foto perbaikan palsu).
- `'RESOLVED'` -> pembeli menekan `Terima & Tutup` (`BUYER_CONFIRM_RESOLVE`), menyimpan `resolvedAt = effectiveNow`. Status `'RESOLVED'` bersifat final dan tidak dapat berubah kembali ke status lain.

### Status Masa Retensi Paspor Rumah (`getWarrantyStatus(unit, effectiveNow)`)
- `deadlineAt = unit.bastSignedAt + unit.retentionDays * DAY_MS`
- `remainingDays = clamp(0, unit.retentionDays, Math.ceil((deadlineAt - effectiveNow) / DAY_MS))`
- Warna indikator dinamis (`tone`):
  - `'TEAL'` jika `remainingDays >= 30`
  - `'AMBER'` jika `7 <= remainingDays <= 29`
  - `'RED'` jika `1 <= remainingDays <= 6`
  - `'EXPIRED'` jika `remainingDays === 0`

### Status SLA Tiket (`getTicketSlaStatus(ticket, effectiveNow)`)
Turunan selector (TIDAK disimpan di dalam state tiket agar selalu konsisten saat `clockOffsetMs` berubah):
- Jika `ticket.status === 'RESOLVED'`:
  - `'RESOLVED_ON_TIME'` bila `ticket.resolvedAt !== null && ticket.resolvedAt <= ticket.slaDeadlineAt`
  - `'RESOLVED_LATE'` bila `ticket.resolvedAt !== null && ticket.resolvedAt > ticket.slaDeadlineAt`
- Jika belum `'RESOLVED'`:
  - `'SLA_BREACHED'` bila `effectiveNow > ticket.slaDeadlineAt`
  - `'APPROACHING_SLA'` bila `ticket.slaDeadlineAt - effectiveNow <= 0.25 * ticket.slaDurationMs`
  - `'ON_TRACK'` selain kondisi di atas

### Klasifikasi Keparahan & Verifikasi Foto (`src/core/verification.ts`)
- `classifyDefectDraft(category, description, room)`: fungsi deterministik berbasis aturan kata kunci konstruksi:
  - Kata kunci struktural/keselamatan (`"atap bocor"`, `"struktur"`, `"fondasi"`, `"ambles"`, `"korslet"`, `"plafon roboh"`) -> `'CRITICAL'` (SLA `3` hari).
  - Kata kunci fungsional (`"rembes"`, `"lembap"`, `"pipa"`, `"sanitasi"`, `"mampet"`, `"kloset"`, `"pintu seret"`, `"jendela"`) -> `'MAJOR'` (SLA `7` hari).
  - Default finishing (`"retak rambut"`, `"cat"`, `"keramik"`, `"nat"`, `"plester"`) -> `'MINOR'` (SLA `14` hari).
- `verifyPhotoFingerprint(fingerprint, existingPhotos)`:
  - Menghitung jarak Hamming dari `hash64` (16 karakter hex / 64 bit).
  - Bila kemiripan tertinggi `>= 85%`, mengembalikan `{ status: 'DUPLICATE_SUSPECTED', similarityPct, matchedTicketId }`.
  - Bila `< 85%`, mengembalikan `{ status: 'VERIFIED_ORIGINAL', similarityPct, matchedTicketId: null }`.

### Skor Mutu Developer & Kelayakan Retensi BTN (`getDeveloperScorecards(state)`)
Dihitung secara murni oleh selector untuk setiap developer mitra:
```text
score = clamp(
  0,
  100,
  Math.round(
    100
    - breachedTicketCount * 15
    - openCriticalCount * 10
    - duplicateAlertCount * 12
    - totalReopenCount * 5
  )
)
```
- `riskCategory`:
  - `'HIJAU'` jika `score >= 80 && openCriticalCount === 0 && duplicateAlertCount === 0`
  - `'RISIKO_TINGGI'` jika `score < 60 || openCriticalCount >= 2 || duplicateAlertCount >= 1`
  - `'PANTAU'` untuk kondisi di antaranya
- `retentionReleaseEligible`: bernilai `true` hanya jika `openCriticalCount === 0 && activeBreachedCount === 0 && duplicateAlertCount === 0`.

### Seed Data Awal (`createInitialState(now)`)
Wajib tersedia saat aplikasi pertama kali dibuka dan saat `RESET_DEMO`:
1. **Unit Aktif Pembeli:** `SPK-2026-JB-04819` (Klaster Griya Harmoni Sejahtera Blok B-14, Kab. Bogor, Tipe 36/60), `retentionDays: 100`, `bastSignedAt: now - 26 * DAY_MS` (sehingga `remainingDays` tepat `74` dari `100` hari).
2. **Tiket Awal di Unit Aktif & Klaster:**
   - `#GK-2026-0142`: Kritis P1 (`Atap Bocor di Ruang Utama`), status `'OPEN'`, memiliki pin di koordinat denah ruang utama, `VERIFIED_ORIGINAL`.
   - `#GK-2026-0138`: Mayor P2 (`Rembesan Air Dinding Kamar Mandi`), status `'AWAITING_BUYER_CONFIRMATION'`, lengkap dengan foto *Before* dan *After* untuk langsung mendemonstrasikan slider komparasi serta tombol `Terima & Tutup` / `Ajukan Ulang`.
   - `#GK-2026-0119`: Minor P3 (`Retak Rambut Plesteran Kamar Depan`), status `'RESOLVED'` tepat waktu.
   - `#GK-2026-0089`: Tiket referensi unit sebelah di klaster yang sama, dengan `hash64` yang memiliki kemiripan `94%` (jarak Hamming 4 bit dari 64 bit) terhadap preset `SIMULATE_DUPLICATE_PHOTO` untuk mendemonstrasikan peringatan foto daur ulang.
3. **Portofolio Eksekutif BTN:** minimal 4 developer mitra lintas Kanwil Jabodetabek & Jawa Barat dengan variasi status `'HIJAU'`, `'PANTAU'`, dan `'RISIKO_TINGGI'` agar *Early Warning Banner* dan *Scorecard* BTN langsung hidup saat dibuka.

## Daftar Event (`AppEvent`)
- `SET_ACTIVE_ROLE` (`'BUYER' | 'DEVELOPER' | 'BTN'`)
- `SELECT_UNIT_BY_SIPETRUK` (`sipetrukId: string`)
- `SUBMIT_DEFECT` (membawa draf laporan, koordinat pin `xPct`/`yPct` `0..100`, `capturedAt`, `photoFingerprint`)
- `SET_OFFLINE_MODE` (`isOffline: boolean`)
- `SYNC_OFFLINE_QUEUE`
- `START_REPAIR` (`ticketId`, `assigneeName`, `note`)
- `SUBMIT_REPAIR_PROOF` (`ticketId`, `afterPhotoFingerprint`, `afterPhotoUrl`, `repairNote`)
- `BUYER_CONFIRM_RESOLVE` (`ticketId`)
- `BUYER_REJECT_REPAIR` (`ticketId`, `reason`)
- `FAST_FORWARD` (`deltaMs: number`)
- `SIMULATE_DUPLICATE_REPORT` (memasukkan draf/tiket simulasi dengan kemiripan `94%` terhadap `#GK-2026-0089`)
- `RESET_DEMO`

Event dengan parameter tidak valid (misalnya `ticketId` tidak ditemukan, `deltaMs <= 0`, atau transisi status terlarang) wajib mengembalikan state tanpa perubahan dan **tidak pernah melempar exception (`throw`)**.

## Invariants (wajib diuji dengan `fast-check`, urutan acak 15-50 event)
1. `remainingDays` masa retensi selalu bilangan bulat dalam rentang `0..unit.retentionDays`, tidak pernah negatif meskipun `now` atau `clockOffsetMs` melompat berbulan-bulan ke depan.
2. Tidak ada tiket yang bisa mencapai status `'RESOLVED'` tanpa melalui event `'BUYER_CONFIRM_RESOLVE'` (atau sudah `'RESOLVED'` sejak *seed* awal). Event developer `START_REPAIR` dan `SUBMIT_REPAIR_PROOF` tidak pernah menghasilkan `'RESOLVED'`.
3. Tiket yang sudah berstatus `'RESOLVED'` bersifat imutabel terhadap perubahan status: tidak pernah kembali menjadi `'OPEN'`, `'IN_PROGRESS'`, `'AWAITING_BUYER_CONFIRMATION'`, atau `'REOPENED'` oleh event apa pun selain `RESET_DEMO`.
4. Event `BUYER_REJECT_REPAIR` tidak pernah mengubah nilai `slaDeadlineAt` asli tiket tersebut dan selalu menaikkan `reopenCount` tepat sebesar `1`.
5. Saat `state.isOffline === true`, event `SUBMIT_DEFECT` yang masih dalam masa garansi hanya menambah panjang `offlineQueue` sebesar `1` tanpa menambah `tickets`; saat `SYNC_OFFLINE_QUEUE` dipanggil ketika `isOffline === false`, seluruh item di `offlineQueue` berpindah menjadi `tickets` dengan mempertahankan `capturedAt` asli dan mengosongkan `offlineQueue`.
6. Laporan `SUBMIT_DEFECT` yang memiliki `capturedAt > unit.bastSignedAt + unit.retentionDays * DAY_MS` tidak pernah masuk ke `tickets` maupun `offlineQueue`.
7. Semua koordinat pin denah (`xPct`, `yPct`) pada setiap tiket selalu terikat dalam rentang `0..100`.
8. Skor mutu setiap developer dari `getDeveloperScorecards(state)` selalu bilangan bulat dalam rentang `0..100`, dan `retentionReleaseEligible` selalu bernilai `false` apabila terdapat minimal satu tiket `'CRITICAL'` belum selesai, satu tiket aktif melanggar SLA, atau satu temuan foto `DUPLICATE_SUSPECTED`.
9. Untuk sembarang `state` dan sembarang `now`: `reduce(state, { type: 'RESET_DEMO' }, now)` selalu menghasilkan objek yang *deep-equal* dengan `createInitialState(now)`.
10. `reduce` tidak pernah melempar *error* (`throw`) untuk urutan event valid maupun tidak valid apa pun.

## Aturan Pengujian
- Jalankan `npx vitest run` dan `npx tsc --noEmit` sebelum menyelesaikan setiap tahap/PR.
- *Property-based tests* menggunakan `fast-check` ditempatkan berdampingan dengan `src/core/reducer.test.ts`.
- Dilarang mengubah atau melemahkan tes hanya demi membuat tes lulus. Jika tes gagal, perbaiki implementasi di `src/core` atau `src/ui`.
