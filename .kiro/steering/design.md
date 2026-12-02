# DESIGN.md - GaransiKu (Triplicate Carbon-Copy BAST & Masking Tape)

## 1. Product Identity & Material Metaphor
- **Product:** GaransiKu - Sistem kendali cacat pasca-serah terima berbasis jangkar **ID Konstruksi SiPetruk**, pemantauan SLA perbaikan pengembang, dan verifikasi pelepasan dana retensi KPR bagi Bank BTN.
- **Aesthetic Direction:** **Carbon-Copy Triplicate BAST Form & Handover Walk Masking Tape**. Mengangkat langsung dua artefak fisik paling dipercaya di lapangan properti Indonesia:
  1. **Formulir NCR Rangkap Tiga (Triplicate Carbonless BAST):**
     - **Lembar 1 - Putih Asli (Bank BTN):** Kertas HVS/bond putih gading bersih untuk arsip kredit & agunan bank.
     - **Lembar 2 - Merah Muda / Pink (Developer Mitra):** Kertas tembusan karbon merah muda untuk surat perintah kerja tukang & kendali SLA pengembang.
     - **Lembar 3 - Kuning / Canary (Pembeli MBR):** Kertas tembusan karbon kuning sebagai pegangan sah penghuni rumah subsidi.
  2. **Lakban Kertas & Spidol Cek Fisik (Masking Tape & Marker):** Saat serah terima kunci, titik keretakan atau bocor ditempeli potongan lakban kertas krem bertuliskan spidol tebal (`P1 BOCOR`, `P2 REMBES`, `OK`).
  3. **Kepercayaan Dokumen Resmi:** Garis tabel tercetak tegas, perforasi sobekan kertas, kotak **Meterai Tempel 10.000 (Simulasi)**, dan **Stempel Basah** berbingkai ganda memberikan rasa kepastian hukum tanpa dekorasi digital palsu.
- **Dial Declaration:** `ENERGY 2 / RHYTHM 3 / MOTION 2`.

---

## 2. Color System & Paper Stocks (WCAG AA Verified)

### Desk & Triplicate Paper Stocks
- **Desk / Kraft Clipboard Surface (`--color-canvas`):** `#E4DDD0` (karton map/meja kerja arsip sehingga lembaran kertas tampak nyata di atasnya)
- **Lembar 1 - Putih Asli (Bank BTN):** Header `#F5F3EE` | Sheet `#FCFBF8` | Rule `rgba(28, 25, 23, 0.22)`
- **Lembar 2 - Merah Muda (Developer):** Header `#FADCE4` | Sheet `#FFF5F7` | Rule `rgba(136, 19, 55, 0.24)` | Accent Ink `#881337`
- **Lembar 3 - Kuning (Pembeli MBR):** Header `#FDE68A` | Sheet `#FFFDF2` | Rule `rgba(120, 53, 15, 0.24)` | Accent Ink `#78350F`

### Carbon Ink & Official Stamp Palette
- **Carbon Ink Primary (`--color-ink-primary`):** `#1C1917` (hitam karbon cetak, kontras > 13:1 di atas ketiga warna kertas)
- **Carbon Ink Secondary (`--color-ink-secondary`):** `#44403C` (abu arang tua, kontras > 7.5:1)
- **Carbon Ink Muted (`--color-ink-muted`):** `#57534E` (kontras >= 5.2:1)
- **Official Ledger Navy (`--color-brand-navy`):** `#14284B` (tinta kop resmi & cetak biru)
- **Verified Stamp Green (`--color-brand-teal`):** `#0F5D4E` (tinta stempel sah / lunas perbaikan)
- **Masking Tape Crêpe (`--color-tape`):** `#F2DFAA` dengan serat halus & tepi gerigi potong

### Semantic Marker & Wet-Stamp Inks
- **Kritis / P1 (Spidol Merah / Lewat SLA):** Text `#991B1B` | Stamp Fill `#FEE2E2` | Border `#B91C1C`
- **Mayor / P2 (Spidol Oranye Tua / Mendekati SLA):** Text `#9A3412` | Stamp Fill `#FFEDD5` | Border `#C2410C`
- **Minor / P3 (Pulpen Biru / Kosmetik):** Text `#1E40AF` | Stamp Fill `#DBEAFE` | Border `#1D4ED8`
- **Selesai / Sah (Stempel Hijau):** Text `#166534` | Stamp Fill `#DCFCE7` | Border `#15803D`

---

## 3. Typography & Printed Form Hierarchy
- **Printed Form Sans:** `"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` untuk kop dokumen, judul bab, dan petunjuk formulir.
- **Typewriter / Carbon Input Font:** `"JetBrains Mono", "Consolas", "Courier New", ui-monospace, monospace` untuk isian formulir yang "diketik/distempel" (`ID Konstruksi SiPetruk`, nomor tiket `#GK-2026-0142`, tanggal BAST, jam ambil foto, `hash64`, dan hitung mundur SLA).
- **Numeric Rule:** Wajib mengaktifkan `font-variant-numeric: tabular-nums` pada seluruh angka hitungan hari, SLA, skor, dan nilai Rupiah.

---

## 4. Shape, Borders & Tactile Mechanics
- **Paper Corners:** Sudut kertas potong tegas (`3px` hingga `6px`), kotak tabel dalam `0px` atau `2px`. Tidak memakai tombol kapsul penuh atau kaca buram (*glassmorphism*).
- **Triplicate Stack Shadow (`.triplicate-stack`):** Efek tumpukan tiga lembar kertas karbon di sisi kanan-bawah (`3px 3px 0 #FADCE4` merah muda + `6px 6px 0 #FDE68A` kuning + garis tepi tinta `1.5px solid #1C1917`).
- **Masking Tape Strip (`.masking-tape`):** Pita lakban kertas krem `#F2DFAA` dengan tepi kiri-kanan bergerigi halus dan kemiringan alami sangat tipis (`-1.2deg` atau `1deg`), dipakai untuk menandai titik cacat di denah dan menempelkan foto bukti.
- **Rubber Stamp (`.rubber-stamp`):** Bingkai ganda tinta stempel (`2px solid currentColor`), huruf kapital tegas berjarak huruf rapat/sedang, sedikit miring (`-2deg`) untuk penanda status resmi.
- **Perforation & Binder Holes:** Garis putus-putus sobekan formulir (`1.5px dashed`) dan lubang map arsip di bagian atas dokumen BAST.
