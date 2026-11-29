# Prompt Pack Kiro: GaransiKu MVP (jalankan berurutan, satu tahap per prompt)

## Persiapan Awal (sekali saja sebelum Stage 0)
1. Inisialisasi proyek Vite + React + TypeScript di folder `GaransiKu` jika belum ada:
   ```bash
   npm create vite@latest . -- --template react-ts
   npm install tailwindcss @tailwindcss/vite lucide-react
   npm install -D vitest fast-check
   ```
2. Pastikan struktur file *steering* dan *stylesheet* berikut sudah berada di tempatnya:
   - `.kiro/steering/product.md`
   - `.kiro/steering/tech.md`
   - `.kiro/steering/design.md`
   - `src/styles/global.css`
3. Pastikan folder `.kiro/` **TIDAK** masuk ke `.gitignore`, dan *commit* `package-lock.json` sejak awal supaya `npm ci` di GitHub Actions berjalan mulus.
4. Hubungkan repositori ke Vercel atau Netlify sejak hari pertama agar setiap PR menghasilkan *Preview URL* untuk dicek di layar HP maupun desktop.

## Aturan Kerja dengan Kiro (Spec Mode + Task/PR)
- **Satu Stage = Satu PR / Satu Sesi Eksekusi.** Jangan menggabungkan beberapa stage sekaligus dalam satu prompt agar Kiro tetap presisi dan hemat kredit.
- Setiap prompt mulai Stage 1 ke atas selalu ditutup kalimat wajib:
  `Run npx vitest run and npx tsc --noEmit and confirm all checks pass before finishing.`
- Sebelum lanjut ke stage berikutnya:
  1. Periksa *diff* file yang berubah (pastikan Stage 2-5 **tidak mengutak-atik** logika bisnis di `src/core/`).
  2. Pastikan semua tes Vitest dan `fast-check` hijau.
  3. Uji klik langsung di browser pada ukuran mobile (`390x844`) dan desktop (`1440x900`).
- Jika hasil Kiro melenceng dua kali berturut-turut pada satu stage: batalkan perubahan (*reset branch*), perjelas prompt, lalu ulangi dari kondisi bersih.

---

## Stage 0: Konfigurasi Tailwind v4, Global CSS, dan Jaring Pengaman CI
*(Jalankan di Task/Vibe Mode)*

```text
Configure Tailwind CSS v4 with `@tailwindcss/vite` in `vite.config.ts`, configure Vitest in `vite.config.ts` (environment: node for `src/core/**/*.test.ts`), and import `./styles/global.css` inside `src/main.tsx` without modifying the tokens or SwiftUI utility classes already defined in `src/styles/global.css`.

Replace the default Vite boilerplate in `src/App.tsx` with a minimal clean shell on `--color-canvas` (`#F2F2F7`) showing the title "GaransiKu MVP" inside a `.card-swift` container so we verify `global.css` loads properly.

Add a GitHub Actions workflow `.github/workflows/ci.yml` that runs `npm ci`, `npx tsc --noEmit`, and `npx vitest run --passWithNoTests` on pushes to `main` and on every pull request. `--passWithNoTests` is temporary until Stage 1 adds the core test suite.

Run npx tsc --noEmit and npx vitest run --passWithNoTests and confirm both exit with code 0 before finishing.
```

---

## Stage 1: Spesifikasi & Mesin Inti `src/core` (Gunakan Kiro Spec Mode)
*(Jalankan di **Kiro Spec Mode** agar Kiro membuat `.kiro/specs/garansiku-core/requirements.md`, `design.md`, dan `tasks.md` terlebih dahulu)*

```text
Create a complete Kiro spec and implementation for the pure TypeScript domain engine of GaransiKu in `src/core/`, strictly following `.kiro/steering/product.md` and `.kiro/steering/tech.md`.

Scope: ONLY pure TypeScript files in `src/core/` (`types.ts`, `initial.ts`, `verification.ts`, `reducer.ts`, `selectors.ts`, and `*.test.ts`), plus removing `--passWithNoTests` from `.github/workflows/ci.yml`. Do NOT build UI or touch CSS in this stage.

Requirements to write in EARS notation inside `requirements.md`:
1. Pure Core Boundary & Time Injection: `src/core` has zero imports from React, DOM, or Web Storage, and never calls `Date.now()`. Every time-dependent calculation uses `effectiveNow = now + state.clockOffsetMs`.
2. Paspor Rumah Seed & Retention Gauge: `createInitialState(now)` initializes active unit `SPK-2026-JB-04819` with `retentionDays = 100` and `bastSignedAt = now - 26 * DAY_MS` (yielding exactly 74 remaining days), seed tickets `#GK-2026-0142` (CRITICAL, OPEN), `#GK-2026-0138` (MAJOR, AWAITING_BUYER_CONFIRMATION with before/after photos), `#GK-2026-0119` (MINOR, RESOLVED), reference ticket `#GK-2026-0089` for duplicate detection, and 4 BTN partner developers across risk tiers.
3. Dynamic Retention Tone: `getWarrantyStatus` clamps `remainingDays` to `0..retentionDays` and maps tone to `TEAL` (>=30d), `AMBER` (7..29d), `RED` (1..6d), and `EXPIRED` (0d).
4. Severity Triage & Derived SLA Status: `classifyDefectDraft` deterministically assigns `CRITICAL` (3d SLA), `MAJOR` (7d SLA), or `MINOR` (14d SLA). `getTicketSlaStatus` derives `ON_TRACK`, `APPROACHING_SLA`, `SLA_BREACHED`, `RESOLVED_ON_TIME`, or `RESOLVED_LATE` from `effectiveNow`.
5. Strict Two-Way Ticket Resolution: `SUBMIT_REPAIR_PROOF` moves a ticket only to `AWAITING_BUYER_CONFIRMATION`. Only `BUYER_CONFIRM_RESOLVE` moves it to `RESOLVED` (irreversible). `BUYER_REJECT_REPAIR` moves it to `REOPENED`, increments `reopenCount`, and preserves the original `slaDeadlineAt`.
6. Offline Queue & Warranty Timestamp Protection: when `isOffline` is true, `SUBMIT_DEFECT` queues valid reports into `offlineQueue` preserving `capturedAt`. `SYNC_OFFLINE_QUEUE` materializes queued items into `tickets` validating warranty eligibility against `capturedAt`, never sync time.
7. 64-bit Perceptual Hash Anti-Duplicate Check: `verifyPhotoFingerprint` computes 64-bit Hamming similarity and flags `DUPLICATE_SUSPECTED` when similarity >= 85% (with `SIMULATE_DUPLICATE_REPORT` producing a 94% match against `#GK-2026-0089`).
8. BTN Developer Quality Scorecard & Retention Release Gate: `getDeveloperScorecards` computes integer score `0..100`, `riskCategory` (`HIJAU`, `PANTAU`, `RISIKO_TINGGI`), and sets `retentionReleaseEligible` to `false` whenever any open critical ticket, active SLA breach, or suspected duplicate exists.
9. Demo Controls & Safety: `FAST_FORWARD`, `SET_ACTIVE_ROLE`, `SELECT_UNIT_BY_SIPETRUK`, `SIMULATE_DUPLICATE_REPORT`, and `RESET_DEMO` work deterministically, and invalid events never throw.

Tasks & Testing requirements:
- Implement `types.ts` -> `verification.ts` -> `initial.ts` -> `reducer.ts` -> `selectors.ts`.
- Write unit tests for every rule above AND `fast-check` property-based tests executing random sequences of 15-50 events verifying all 10 invariants in `tech.md`.
- Remove `--passWithNoTests` from `.github/workflows/ci.yml`.

Run npx vitest run and npx tsc --noEmit and confirm all checks pass before finishing.
```

> **Cek sebelum menyetujui Spec Stage 1:** Buka `.kiro/specs/garansiku-core/requirements.md` dan pastikan ke-10 *invariants* dari `tech.md` serta aturan larangan penutupan tiket sepihak oleh developer tertulis lengkap di *acceptance criteria*.

---

## Kiro Hooks (buat di `.kiro/hooks/` setelah Stage 1 selesai)

Simpan dua *hook* ini agar menjaga kualitas kode selama mengerjakan UI di Stage 2 sampai Stage 5:

1. **Hook 1: Penjaga Mesin Inti (`core-invariant-guard`)**
   ```text
   Trigger: On file save matching `src/core/**/*.ts`
   Action: Run `npx vitest run`. If any unit test or fast-check invariant fails, explain which domain rule broke and propose a fix in the implementation without weakening the test assertions.
   ```
2. **Hook 2: Filter Desain Taktil & Anti-Slop (`swiftui-quality-guard`)**
   ```text
   Trigger: On file save matching `src/ui/**/*.tsx`
   Action: Verify that:
   1. No file in `src/ui/` mutates state outside dispatched `AppEvent`s.
   2. Every numeric metric, SLA countdown, and retention counter uses `tabular-nums`.
   3. No em dash character appears anywhere in UI strings.
   4. Every `<button>` and interactive pin has a real handler, accessible label, keyboard support, and minimum 44x44px hit area.
   ```

---

## Stage 2: Layer Effects, Pengalih Peran, & Bilah Demo Juri (`src/effects` + `src/ui/shell`)

```text
Build the `src/effects/` layer and the top-level application shell in `src/ui/shell/`, strictly adhering to `tech.md` and `design.md` without modifying `src/core/`.

1. In `src/effects/`:
   - `clock.ts`: `useEffectiveClock(intervalMs = 1000)` hook returning real `Date.now()` for selectors and reducer dispatches.
   - `storage.ts`: safe `localStorage` persistence for `AppState` plus `IndexedDB` persistence (with `localStorage` fallback) for `offlineQueue`, wrapping every read/write in `try/catch`.
   - `imageHash.ts`: client-side `<canvas>` 9x8 grayscale difference-hash (`computePhotoFingerprint(fileOrDataUrl, capturedAt)`) producing a real 16-char hex 64-bit hash, plus clean SVG data-URL sample photos for seed/camera fallback so every ticket image renders crisply offline.
   - `clipboard.ts`: safe copy helper with fallback.

2. In `src/ui/shell/`:
   - `DynamicIslandToast.tsx`: sleek capsule notification sliding down from top center using `--ease-spring` for events like copying ID Konstruksi SiPetruk, queuing offline reports (`Offline • N laporan antre di perangkat`), syncing queue, or submitting tickets.
   - `DemoControlBar.tsx`: compact floating/collapsible judge toolbar labeled `SIMULASI JURI` containing:
     * Role Switcher pills: `1. Pembeli (PWA)`, `2. Developer Mitra`, `3. Eksekutif BTN` -> dispatches `SET_ACTIVE_ROLE`
     * `+7 Hari` & `+30 Hari` -> dispatches `FAST_FORWARD`
     * `Uji Duplikat 94%` -> dispatches `SIMULATE_DUPLICATE_REPORT` and triggers toast
     * `Mode Offline` toggle -> dispatches `SET_OFFLINE_MODE` (and automatically dispatches `SYNC_OFFLINE_QUEUE` when toggled back online)
     * `Reset` -> dispatches `RESET_DEMO`
   - Wire `src/App.tsx` to load initial state via `createInitialState(Date.now())` (hydrated safely from storage) and render the active role workspace placeholder showing live derived state numbers so we can verify end-to-end event flow.

Do not change any domain logic in `src/core/`.
Run npx vitest run and npx tsc --noEmit and confirm all checks pass before finishing.
```

---

## Stage 3: Portal Pembeli PWA & 5 Komponen Signature (`src/ui/buyer`)

```text
Implement the complete Mobile-First Buyer PWA workspace in `src/ui/buyer/` following `.kiro/steering/design.md` (Sections 5A, 6, and 7) and `src/styles/global.css`. Do not modify `src/core/`.

Frame the Buyer view inside a responsive mobile-first container (full width on mobile screens, centered native-like phone viewport max-w-[430px] on wide desktop screens when Buyer role is selected so judges on laptops immediately feel the iOS PWA ergonomics).

Required screens & components:
1. Navigation Shell:
   - Collapsible SwiftUI Large Title header (`32px Bold` shrinking smoothly into a `.glass-ultra-thin` sticky top bar on scroll) + quick button to open `Scan QR / Input ID Konstruksi SiPetruk` sheet (`SPK-2026-JB-04819` plus selectable neighbor unit).
   - Floating bottom tab bar (`12px` above bottom, `.glass-regular`, `rounded-full`) with 4 tabs: `Paspor`, `Lapor`, `Tiket`, `Profil & BAST` with sliding active pill indicator.
2. Tab `Paspor` (Layar 1 & Layar 2 Denah):
   - **Kartu Paspor Rumah** (`.card-paspor-wallet`): `Terhubung SiPetruk` glass badge, tap-to-copy `SPK-2026-JB-04819` (`font-mono`) firing the Dynamic Island toast, unit & BAST metadata, and **Live Warranty Gauge** (`Sisa X dari 100 Hari Masa Retensi`, `tabular-nums`, dynamic bar color Teal / Amber / Red from `getWarrantyStatus`).
   - **Interactive Floorplan Defect Pinning**: crisp architectural SVG floorplan of Rumah Subsidi Tipe 36/60 (Ruang Utama, Kamar Depan, Kamar Belakang, Kamar Mandi, Dapur/Belakang) with smooth zoom controls (`.glass-ultra-thin`), tactile `30px` pins (`--ease-spring` drop, soft pulse halo on `CRITICAL` P1 pins), and a slide-up bottom sheet on pin click showing photo preview, SLA countdown, and link to ticket detail.
3. Tab `Lapor` (Alur Lapor Cacat 3 Langkah):
   - Step 1: Camera capture / file input (`accept="image/*" capture="environment"`) + quick preset sample photo buttons for desktop judges. On photo selection, run `computePhotoFingerprint` and display a 900ms **Scanning Shimmer** (`#5856D6` -> `#0D9488`) checking photo originality.
   - Step 2: Tap floorplan coordinate (`xPct`, `yPct`) to drop pin + horizontal scrolling room pills + defect category & description input.
   - Step 3: Classification confirmation card showing `classifyDefectDraft` output (e.g. `Saran Klasifikasi: Mayor (P2) - Rembesan Air`, `Estimasi SLA: 7 Hari`), verification pill (`Foto Asli` or `Kemiripan 94% dengan #GK-2026-0089`), and tactile `.btn-swift-accent` submit button (`Kirim Laporan Cacat`, queuing locally if offline).
4. Tab `Tiket` (Layar 3 Timeline & Verifikasi Dua Arah):
   - Inset grouped list of unit tickets with severity & SLA badges (`tabular-nums`), expandable into vertical status timeline (`Dilaporkan` -> `Ditangani Tukang` -> `Menunggu Konfirmasi Pembeli` -> `Selesai`).
   - **Before / After Interactive Comparison Card** on tickets in `AWAITING_BUYER_CONFIRMATION` (such as `#GK-2026-0138`): pointer/touch-draggable split comparison slider with `.glass-ultra-thin` timestamp pills and tactile buttons `Ajukan Ulang` (`BUYER_REJECT_REPAIR`) and `Terima & Tutup` (`BUYER_CONFIRM_RESOLVE`).
   - Duplicate comparison modal when clicking `Bandingkan Foto` on flagged tickets.
5. Tab `Profil & BAST`: summary of BAST contract terms, 90-180 day retention scope vs independent renovation exclusions, and complementary links info (SiPetruk, Aku Huni, BENAR-PKP).

Ensure WCAG AA contrast, keyboard accessibility (`Escape` closes sheets/modals), `prefers-reduced-motion` support, and zero em dashes.
Run npx vitest run and npx tsc --noEmit and confirm all checks pass before finishing.
```

---

## Stage 4: Dashboard Developer Mitra (`src/ui/developer`)

```text
Implement the Desktop/Tablet Developer Dashboard in `src/ui/developer/` following `.kiro/steering/design.md` (Section 5B) and `src/styles/global.css`. Do not modify `src/core/`.

Components & behaviors required:
1. macOS/iPadOS Layout Shell:
   - Responsive `.glass-regular` sidebar (`250px` on desktop, slide-over drawer on mobile) showing active developer identity, project cluster selector, navigation items, and a live red counter badge for open `CRITICAL` (P1) tickets.
2. KPI Bento Row (4 `.card-swift` metric cards with `tabular-nums` and crisp inline SVG trend sparklines):
   - `Tiket Aktif & P1 Kritis`
   - `Kepatuhan SLA Proyek (%)`
   - `Skor Mutu Mitra BTN (0-100)`
   - `Status Pencairan Retensi BTN` (`Siap Verifikasi Cair` in green when `retentionReleaseEligible` is true, or `Tertahan: Selesaikan P1/SLA` in amber/red with exact blocker count)
3. Sliding Segmented Control & Ticket Table:
   - Tactile segmented filter (`Semua`, `Kritis P1`, `Cek Bukti`, `Lewat SLA`, `Menunggu Pembeli`) with smooth sliding white capsule indicator and honest empty state when a filter has 0 items.
   - Ticket rows showing Ticket ID (`font-mono`), SiPetruk Unit ID, room & category, severity badge, live SLA countdown/breach badge (`tabular-nums`), and verification pill.
4. Floating Right Inspector Drawer (`TicketInspectorDrawer.tsx`):
   - Clicking any ticket opens a floating right panel (`rounded-[20px]`, `.card-swift` / `.glass-regular`, closable via `Escape`) displaying:
     * Buyer's *Before* photo, timestamp, and mini SVG floorplan highlighting the exact pin coordinate.
     * Anti-duplicate alert card (`Kemiripan 94% dengan Tiket #GK-2026-0089` + side-by-side comparison modal) when flagged.
     * Action form for `OPEN` / `REOPENED` tickets: assign technician name + schedule note -> dispatches `START_REPAIR` (`.btn-swift-primary`).
     * Action form for `IN_PROGRESS` tickets: upload/select *After* repair photo (computing real 64-bit dHash via `computePhotoFingerprint`) + repair note -> dispatches `SUBMIT_REPAIR_PROOF` (`.btn-swift-accent`), clearly informing the developer that status becomes `Menunggu Konfirmasi Pembeli`.

Ensure full responsiveness, keyboard navigation, and zero em dashes.
Run npx vitest run and npx tsc --noEmit and confirm all checks pass before finishing.
```

---

## Stage 5: Dashboard Eksekutif & Risiko Agunan BTN + Final Polish (`src/ui/btn`)

```text
Implement the BTN Executive & Collateral Risk Analytics Dashboard in `src/ui/btn/` following `.kiro/steering/design.md` (Section 5C), then perform a full cross-role quality and accessibility pass. Do not modify `src/core/`.

1. BTN Executive Workspace (`src/ui/btn/`):
   - Top Executive Header: period segmented picker (`30 Hari`, `Kuartal`, `YTD`), filter pills (`Semua Kanwil`, `Jabodetabek`, `Jawa Barat`, plus developer/risk filter), and honest badge `Data Simulasi Pilot FLPP`.
   - **Live Early Warning Banner**: prominent card with subtle pulse dot listing active portfolio alerts derived from `getBtnEarlyWarnings(state)` (clusters with open P1 structural defects, SLA breaches, or duplicate photo alerts, with 1-click button to inspect the developer/cluster).
   - **Portfolio KPI Overview & Interactive Project Quality Map/Grid**:
     * Aggregate metrics (`Unit Terpantau Pasca-BAST`, `Rasio Penyelesaian Tepat SLA`, `Agunan Risiko Tinggi`, `Estimasi Biaya Kerusakan Dini Tercegah`).
     * Visual cluster quality grid/map per housing project showing defect density by severity (P1/P2/P3) and retention health, clickable to filter details.
   - **Developer Quality Scorecard List**:
     * Cards for each partner developer featuring an inline SVG circular progress ring (`0-100` score, Apple Activity Ring style), SLA compliance percentage, reopen rate, risk badge (`Hijau`, `Pantau`, `Risiko Tinggi`), and **Rekomendasi Bank BTN** (`Rekomendasi Cair Retensi & Kuota KYG Aman` vs `Tahan Retensi Pemeliharaan & Audit Lapangan`).

2. Cross-App Final Verification & Polish:
   - Verify seamless live state sync across all 3 roles: reporting a P1 defect as Pembeli immediately increments the Developer P1 badge, updates the BTN Early Warning Banner, and adjusts the Developer Quality Score; confirming `Terima & Tutup` as Pembeli immediately restores compliance metrics.
   - Audit every screen for `prefers-reduced-motion: reduce`, WCAG AA text contrast, 44x44px touch targets, focus rings (`:focus-visible`), and zero em dashes in any `.ts` or `.tsx` file.

Run npx vitest run, npx tsc --noEmit, and npm run build and confirm zero errors before finishing.
```

---

## Panduan Pengambilan 5 Layar untuk Slide 5 Pitch Deck
Begitu Stage 5 selesai dijalankan di Kiro, ambil 5 tangkapan layar bersih berikut (sembunyikan/lipat bilah demo saat *screenshot*):
1. **Layar 1 (Scan QR & Paspor Rumah):** Peran `Pembeli` -> Tab `Paspor` menampilkan Kartu Paspor Rumah `SPK-2026-JB-04819` dan sisa `74 dari 100 Hari Masa Retensi`.
2. **Layar 2 (Form Lapor Cacat & Pin Denah):** Peran `Pembeli` -> Tab `Lapor` pada tahap penandaan titik di Denah Tipe 36/60 beserta hasil saran klasifikasi & verifikasi keaslian foto.
3. **Layar 3 (Timeline Tiket & Slider Before/After):** Peran `Pembeli` -> Tab `Tiket` membuka tiket `#GK-2026-0138` dengan *draggable slider* *Before/After* dan tombol `Terima & Tutup`.
4. **Layar 4 (Dashboard Developer & Inspector):** Peran `Developer Mitra` menampilkan 4 KPI Bento, tabel SLA, dan panel *Inspector* kanan terbuka pada tiket `#GK-2026-0142` atau temuan duplikat `94%`.
5. **Layar 5 (Dashboard Risiko & Peta Mutu BTN):** Peran `Eksekutif BTN` menampilkan *Early Warning Banner*, Peta Mutu Proyek, dan *Developer Quality Scorecard* beserta status pencairan dana retensi.

## Urutan Demo Live Pitching (< 2,5 Menit)
1. Buka **Portal Pembeli** -> ketuk kode `SPK-2026-JB-04819` (toast salin muncul), tunjukkan sisa `74 hari` masa retensi dan ketuk pin merah P1 di denah.
2. Aktifkan **Mode Offline** di bilah simulasi -> buat 1 laporan cacat baru -> tunjukkan kapsul `"Offline • 1 laporan antre di perangkat"`, lalu matikan *offline* agar laporan otomatis tersinkron ke server.
3. Pindah ke **Dashboard Developer** -> klik `Uji Duplikat 94%` untuk memperlihatkan deteksi foto daur ulang `#GK-2026-0089`, lalu buka tiket aktif dan unggah bukti perbaikan *After* (tunjukkan bahwa developer tidak bisa menutup tiket sepihak).
4. Kembali ke **Portal Pembeli** -> geser slider *Before/After* dan klik `Terima & Tutup`.
5. Pindah ke **Dashboard Eksekutif BTN** -> klik `+30 Hari` untuk mendemonstrasikan perubahan SLA & indikator retensi secara *real-time* terhadap *Developer Quality Score* dan status kelayakan pencairan dana retensi KPR.
