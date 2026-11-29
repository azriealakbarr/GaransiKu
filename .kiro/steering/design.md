# DESIGN.md — GaransiKu (SwiftUI Tactile Proptech)

## 1. Product Identity & Visual Philosophy
- **Product:** GaransiKu — Paspor Rumah digital berbasis jangkar **ID Konstruksi SiPetruk** untuk pelaporan cacat pasca-serah terima, pemantauan SLA perbaikan developer, dan *early warning* mutu agunan bagi BTN.
- **Aesthetic Direction:** *Tactile SwiftUI & Institutional Trust*. Menggabungkan kredibilitas perbankan/publik dengan kehalusan visual khas iOS/macOS modern (SwiftUI). **Dilarang tampil flat/datar**: antarmuka harus terasa hidup, punya dimensi ruang, responsif terhadap sentuhan, dan mengalir mulus dengan fisika *spring*.
- **Design Principles:**
  1. **Tactile & Alive:** Setiap tombol, kartu, dan pin denah memiliki *depth* (cahaya tepi atas, bayangan halus berlapis) dan reaksi sentuh instan (`scale` + transisi *spring*).
  2. **Translucent Depth (Vibrancy):** Gunakan material kaca buram (*frosted glass*) pada Navigation Bar, Tab Bar, dan Sheet mengambang agar konten di baliknya tetap terasa hidup dan kontekstual.
  3. **Evidence-First & Zero Ambiguity:** Foto bukti, pin denah, *timestamp*, status SLA, dan peringatan AI tetap menjadi pusat perhatian dengan kontras tinggi dan warna semantik yang tegas.

---

## 2. Color System & Materials

### Brand & Dynamic Surfaces
- **Brand Primary (Trust Navy):** `#0F3D6E` (Button gradient: `#1A5494` → `#0D345E`)
- **Brand Accent (Verified Teal):** `#0D9488` (Button gradient: `#14B8A6` → `#0F766E`)
- **System Grouped Canvas (Latar Utama):** `#F2F2F7` (Apple System Gray 6 — memberi kontras alami agar kartu putih "terangkat")
- **Elevated Card Surface:** `#FFFFFF` dengan *specular highlight* tipis di sisi atas
- **Surface Subtle / Well:** `#E5E5EA` / `rgba(118, 118, 128, 0.12)` (untuk *track* Segmented Control & Search Bar)
- **Text Primary:** `#0F172A`
- **Text Secondary:** `#475569`
- **Text Muted:** `#8E8E93` (iOS Secondary Label)

### SwiftUI Glass Materials (Vibrancy)
- **`.ultraThinMaterial` (Header / Floating Pill / Map Overlay):** `rgba(255, 255, 255, 0.72)` + `backdrop-filter: blur(20px) saturate(180%)` + border `1px solid rgba(255, 255, 255, 0.65)`.
- **`.regularMaterial` (Bottom Tab Bar / Sheet / Popover):** `rgba(255, 255, 255, 0.84)` + `backdrop-filter: blur(28px) saturate(180%)` + border `1px solid rgba(15, 23, 42, 0.08)`.

### Semantic: Severity & SLA Status (Vibrant Tints)
- **Kritis / P1 (Struktural — SLA Breached):** Text `#D70015` | Fill `rgba(255, 59, 48, 0.12)` | Solid Accent `#FF3B30`
- **Mayor / P2 (Fungsional — Mendekati SLA):** Text `#B25000` | Fill `rgba(255, 149, 0, 0.14)` | Solid Accent `#FF9500`
- **Minor / P3 (Estetika / Finishing):** Text `#0055D4` | Fill `rgba(0, 122, 255, 0.12)` | Solid Accent `#007AFF`
- **Selesai / Aman / On-Track:** Text `#007A3D` | Fill `rgba(52, 199, 89, 0.14)` | Solid Accent `#34C759`

### Semantic: AI Verification Layer (Khusus Fitur Pembeda)
- **AI Intelligence Glow:** Gradient lembut `#5856D6` → `#0D9488` (untuk animasi *scanning* foto & badge klasifikasi otomatis)
- **AI Insight Pill:** Text `#4338CA` | Fill `rgba(88, 86, 214, 0.12)`
- **AI Fraud / Duplicate Photo Alert:** Text `#C81E3A` | Fill `rgba(255, 45, 85, 0.12)` | Border `rgba(255, 45, 85, 0.30)`

---

## 3. Typography (Apple HIG Scale)
- **Primary UI Font:** `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Plus Jakarta Sans", sans-serif`.
- **Technical / Audit Font:** `"SF Mono", "JetBrains Mono", monospace` untuk **ID Konstruksi SiPetruk**, Nomor Tiket (`#GK-2026-0142`), dan *timestamp*.
- **Numeric Rule:** Wajib aktifkan `font-variant-numeric: tabular-nums` pada hitung mundur masa garansi, timer SLA, dan metrik skor BTN.
- **Dynamic Header Behavior (PWA):**
  - Gunakan **SwiftUI Large Title** (`30px–34px Bold`, `tracking: -0.025em`) di bagian atas layar.
  - Saat halaman di-*scroll* ke bawah, Large Title mengecil mulus ke tengah *sticky translucent navigation bar* (`17px SemiBold`).

---

## 4. Shape, Depth & Spring Motion

### Continuous Corners (Squircle Feel)
- **Hero / Wallet Card (Paspor Rumah):** `24px`
- **Grouped Inset Card / Modal Sheet:** `20px`
- **Primary & Secondary Button:** `14px` (form/sheet) atau `9999px` (pill CTA mengambang)
- **Input Field & Search Bar:** `12px`
- **Thumbnail Bukti Foto:** `12px`

### Layered Elevation (Anti-Flat Rule)
- **Elevated Card Shadow:** Kombinasi dua lapis bayangan halus: `0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -4px rgba(15, 23, 42, 0.07)` + hairline `1px solid rgba(255, 255, 255, 0.8)` di dalam.
- **Primary Tactile Button (`.buttonStyle(.borderedProminent)`):**
  - Latar gradien vertikal halus (lebih terang 8% di atas, lebih dalam di bawah).
  - Kilau cahaya atas (*inner rim light*): `inset 0 1px 0 rgba(255, 255, 255, 0.32)`.
  - Bayangan berwarna lembut (*colored glow*): `0 6px 18px -4px rgba(15, 61, 110, 0.38)`.
- **Tinted Button (`.buttonStyle(.bordered)`):** Latar transparan berwarna lembut (`12%` opacity), tanpa bayangan berat, teks tebal berwarna aksen.

### Spring Physics & Micro-Interactions
- **Press Feedback:** Semua tombol, kartu interaktif, dan item tab wajib memiliki reaksi tekan `active:scale-[0.96]` dengan kurva *spring* cepat (`160ms cubic-bezier(0.34, 1.56, 0.64, 1)`).
- **Transitions (Framer Motion / CSS):** Gunakan fisika *spring* (`stiffness: 380, damping: 28, mass: 0.9`) untuk *bottom sheet*, perpindahan *segmented control*, kemunculan pin denah, dan ekspansi kartu.
- **No Jarring Popups:** Hindari dialog kaku muncul tiba-tiba; gunakan *slide-up sheet* dengan *drag handle* di mobile dan *translucent popover/inspector drawer* di desktop.

---

## 5. Multi-Role Layout Architecture

### A. Portal Pembeli (PWA Mobile-First — iOS Native Feel)
- **Navigation Shell:**
  - **Top Bar:** Collapsible Large Title + tombol profil/notifikasi berbentuk lingkaran kaca.
  - **Floating Tab Bar:** Melayang `12px` di atas *safe-area* bawah (`rounded-full`, `.regularMaterial`, bayangan lembut) berisi 4 menu (`Paspor`, `Lapor`, `Tiket`, `Profil`). Item aktif ditandai kapsul lembut berwarna *brand tint* dengan transisi meluncur.
- **Inset Grouped List:** Daftar riwayat tiket, data BAST, dan rincian unit disusun dalam grup kartu putih membulat di atas latar `#F2F2F7` dengan garis pemisah parsial (berjarak `16px` dari tepi kiri).

### B. Dashboard Developer (Web Desktop — macOS / iPadOS SwiftUI Feel)
- **Shell:** **Translucent Sidebar** (`250px`, latar semi-transparan di atas kanvas) dengan navigasi bertingkat dan *badge* jumlah tiket P1 berwarna merah menyala.
- **Main Workspace:**
  - **KPI Bento Cards:** 4 kartu metrik dengan ikon dalam lingkaran *soft-tinted*, angka besar `tabular-nums`, dan *sparkline* tren tipis.
  - **Sliding Segmented Control:** Filter status (`Semua`, `Kritis P1`, `Cek AI`, `Lewat SLA`) dengan indikator kapsul putih yang meluncur mulus saat berpindah tab.
  - **Inspector Sheet / Drawer:** Klik baris tiket memunculkan panel inspektor kanan melayang (`rounded-2xl`, shadow lembut, margin `12px` dari tepi layar) untuk melihat foto bukti, denah, hasil AI, dan form bukti perbaikan tanpa meninggalkan daftar.

### C. Dashboard BTN (Web Executive & Risk Analytics)
- **Shell:** Sidebar bergaya macOS + Toolbar atas dengan *segmented period picker* (`30 Hari`, `Kuartal`, `YTD`) dan *filter pills* transparan (`Kanwil`, `Developer`, `Proyek`).
- **Main Workspace:**
  - **Live Early Warning Banner:** Kartu bergradien lembut dengan indikator denyut (*subtle pulse dot*) untuk proyek dengan lonjakan cacat struktural atau anomali foto duplikat.
  - **Developer Quality Scorecard:** Kartu peringkat dengan *circular progress gauge* (seperti Apple Activity Ring tipis) untuk Skor Mutu `0–100`, rata-rata SLA, dan status mitigasi risiko (`Hijau / Pantau / Risiko Tinggi`).

---

## 6. Signature Components Specification

### 1. Kartu Paspor Rumah (Gaya Apple Wallet Pass)
- Kartu hero berdimensi fisik dengan sudut `24px`, gradien mewah **Trust Navy → Deep Teal** (`#0F3D6E` → `#134E6F` → `#0D6E6E`), kilau halus di tepi atas, dan tekstur pola arsitektural sangat samar (`opacity: 0.06`).
- Bagian atas: Badge kaca `Terhubung SiPetruk` + kode **ID Konstruksi SiPetruk** (monospace, sekali ketuk langsung salin dengan *toast* kapsul melayang ala Dynamic Island).
- Bagian bawah: **Live Warranty Gauge** — *progress bar* bercahaya lembut menampilkan `Sisa 74 dari 100 Hari Masa Retensi` dengan warna dinamis (Teal → Amber `< 30 hari` → Merah `< 7 hari`).

### 2. Interactive Floorplan Defect Pinning (Denah Interaktif)
- Kanvas denah berada di dalam kartu putih dengan *zoom/pan* mulus dan kontrol zoom mengambang berbahan `.ultraThinMaterial`.
- **Pin Cacat Taktil:** Pin berbentuk tetesan/lingkaran `30px` dengan tepi putih `2.5px`, bayangan jatuh lembut, dan animasi memantul (*bounce drop*) saat diletakkan. Pin **Kritis P1** memiliki lingkaran denyut (*soft pulse halo*) agar langsung mencolok.
- Mengetuk pin mengangkat **Draggable Bottom Sheet** (`.presentationDetents([.medium, .large])`) berisi preview foto, status SLA, dan tombol detail.

### 3. Alur Lapor Cacat 3 Langkah (Interactive Sheet Flow)
- **Langkah 1 — Ambil Bukti Foto & Live AI Scan:**
  - Antarmuka kamera bersih dengan *glass badge* penanda waktu & ID unit.
  - Saat foto dipilih, tampilkan animasi **AI Scanning Shimmer** (cahaya gradien indigo-teal menyapu foto) dengan label hidup: `"Memverifikasi keaslian foto & menganalisis kerusakan..."`.
- **Langkah 2 — Tandai Lokasi di Denah:** Ketuk titik kerusakan → pin jatuh memantul + pilihan ruangan berbentuk *horizontal scrolling pill*.
- **Langkah 3 — Konfirmasi AI & Kirim:** Kartu ringkasan dengan hasil klasifikasi AI (`Saran AI: Mayor — Rembesan Air`, estimasi SLA `7 hari`) + tombol taktil penuh `Kirim Laporan Cacat` yang bertransformasi menjadi tanda centang animasi saat sukses.

### 4. AI Verification & Anti-Duplicate Pill
- **Lolos Verifikasi:** Kapsul kaca hijau/indigo dengan ikon perisai centang: `✓ Foto Asli • Terverifikasi AI`.
- **Terindikasi Duplikat / Daur Ulang:** Kartu peringatan berwarna Rose lembut dengan efek sorot tipis: `⚠ Kemiripan 94% dengan Tiket #GK-2026-0089` + tombol *tinted* `Bandingkan Foto` yang membuka modal komparasi interaktif.

### 5. Before / After Interactive Comparison Card
- Kartu perbandingan foto laporan Pembeli vs bukti perbaikan Developer dilengkapi **draggable comparison slider** (geser kiri-kanan) di mobile maupun desktop, lengkap dengan kapsul *timestamp* `.ultraThinMaterial` di sudut foto.
- Di bagian bawah terdapat dua tombol taktil bersebelahan: `Ajukan Ulang` (*tinted red/neutral*) dan `Terima & Tutup` (*prominent teal/navy*).

---

## 7. PWA & Native-Like UX Guidelines
- **Touch Target:** Minimum `44x44px` di seluruh tombol, pin, dan chip.
- **Dynamic Island-style Toast:** Notifikasi status (tersalin, laporan terkirim, mode offline) tampil sebagai kapsul gelap/kaca ramping yang meluncur turun dari atas layar dengan animasi *spring*.
- **Offline-First Reporting Queue:** Saat sinyal hilang di lokasi perumahan, laporan disimpan otomatis ke `IndexedDB` dan kapsul status di atas menampilkan: `"Offline • 1 laporan antre di perangkat"`.
- **Skeleton Shimmer:** Gunakan *shimmer* halus bergerak lembut sesuai bentuk kartu (Wallet card, list row, chart) saat memuat data.
