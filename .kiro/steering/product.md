# Product: GaransiKu

Kompetisi: **BTN Housingpreneur Batch 3 (2026)**
Jalur & Kategori: **Business Ideation (Mahasiswa) - Housing Innovation**

## Apa yang kami bangun
**GaransiKu** adalah platform manajemen tiket cacat konstruksi pasca-serah terima (Paspor Rumah digital) untuk rumah subsidi FLPP/Tapera yang menempel pada **ID Konstruksi SiPetruk** dan **Berita Acara Serah Terima (BAST)**. Platform ini mengubah keluhan fisik rumah pasca-akad menjadi tiket kerja perbaikan dua arah yang memiliki batas waktu SLA, hitung mundur masa retensi, verifikasi bukti foto sebelum-sesudah, serta sinyal risiko kualitas agunan untuk **PT Bank Tabungan Negara (Persero) Tbk (BTN)**.

## Posisi di ekosistem pemerintah (melengkapi, bukan menggantikan)
GaransiKu tidak mengklaim sebagai kanal pengaduan pertama, melainkan menutup celah eksekusi perbaikan setelah rumah dihuni:
- **SiPetruk & SiKumbang:** menjaga kelayakan struktur dan katalog unit **sebelum akad**. GaransiKu meneruskan ID Konstruksi SiPetruk ke fase **setelah BAST**.
- **Aku Huni & MBR Rating (BP Tapera):** berfokus pada pelaporan mandiri keterhunian berkala dan ulasan bintang terhadap developer, bank, serta lingkungan. GaransiKu menyediakan alur kerja teknis penyelesaian cacat per unit.
- **BENAR-PKP (Kementerian PKP):** kanal pengaduan masyarakat lintas lembaga berbasis nomor tiket. GaransiKu mengikat langsung laporan pembeli ke antrean kerja tukang developer, SLA perbaikan, dan syarat verifikasi pelepasan dana retensi KPR di BTN.

## Pengguna utama (3 peran dalam 1 ekosistem)
1. **Pembeli Rumah Subsidi (MBR):** melaporkan cacat bangunan lewat PWA ringan cukup dengan pindai QR unit atau memasukkan ID Konstruksi SiPetruk, menandai titik rusak di denah rumah, memantau hitung mundur masa retensi BAST, serta menyetujui atau menolak klaim perbaikan developer lewat perbandingan foto *Before/After*.
2. **Developer Mitra BTN:** mengelola antrean tiket perbaikan per klaster, memprioritaskan cacat struktural (P1) sebelum melanggar SLA, melindungi diri dari klaim di luar masa garansi atau akibat renovasi mandiri penghuni, dan mengunggah foto bukti penyelesaian untuk menjaga kelancaran pencairan dana retensi.
3. **Eksekutif & Analis Risiko BTN:** memantau peta mutu agunan KPR per proyek/kanwil, menerima peringatan dini (*early warning*) atas lonjakan cacat struktural atau indikasi foto manipulasi/duplikat, serta menggunakan *Developer Quality Score* (`0-100`) sebagai acuan pelepasan dana retensi masa pemeliharaan dan persetujuan kuota Kredit Yasa Griya (KYG) berikutnya.

## Ide inti: Tiket Cacat Dua Arah Berjangkar Retensi
- Setiap unit rumah subsidi memiliki **Kartu Paspor Rumah** berjangkar kode unik **ID Konstruksi SiPetruk** dan tanggal BAST yang menghitung mundur masa retensi pemeliharaan (standar kontrak/PKS 90-180 hari; unit sampel default `100 hari` dengan sisa `74 hari` saat pemuatan awal).
- Setiap laporan cacat diklasifikasikan ke tiga tingkat keparahan dengan batas waktu SLA tegas:
  - **Kritis / P1 (Struktural & Keselamatan, SLA 3 hari):** atap bocor deras, penurunan lantai/fondasi, retak tembus struktur, korsleting listrik utama.
  - **Mayor / P2 (Fungsional, SLA 7 hari):** rembesan air dinding, saluran sanitasi mampet, pintu/jendela melintir tidak bisa dikunci.
  - **Minor / P3 (Estetika / Finishing, SLA 14 hari):** retak rambut plesteran, cat mengelupas, nat keramik kurang rapi.
- **Verifikasi Bukti & Anti-Duplikat:** setiap foto yang masuk dipindai sidik jari visualnya (*perceptual hash* 64-bit) dan penanda waktunya untuk mendeteksi foto daur ulang antar-unit atau klaim perbaikan fiktif (contoh: peringatan kemiripan `94%` dengan tiket lama `#GK-2026-0089`).
- **Penutupan Dua Arah:** developer tidak dapat menutup tiket secara sepihak. Pengunggahan foto sesudah perbaikan hanya mengubah status menjadi `Menunggu Konfirmasi Pembeli`. Tiket baru berstatus `Selesai` setelah pembeli menekan `Terima & Tutup` pada slider komparasi *Before/After* (atau menjadi `Diajukan Ulang` jika perbaikan belum tuntas).

## Keunggulan pembeda ( selaras kriteria Housing Innovation )
- **Bukan sekadar form komplain:** menghubungkan titik lokasi di denah interaktif, SLA tukang, dan *scoring* risiko agunan bank dalam satu rantai data per ID unit.
- **Offline-first untuk lokasi perumahan baru:** klaster rumah subsidi pinggiran kota sering terkendala sinyal seluler. Pembeli tetap bisa memotret dan menyimpan laporan ke antrean lokal perangkat; penanda waktu pengajuan tetap tercatat saat foto diambil sehingga hak masa garansi tidak hangus.
- **Insentif finansial nyata:** kepatuhan SLA dan penyelesaian cacat P1/P2 terhubung langsung ke indikator kelayakan pelepasan dana retensi KPR dan reputasi kemitraan developer di BTN.

## Aturan bahasa, nada, dan kejujuran data
- Bahasa Indonesia yang jelas, sopan, lugas, dan mudah dipahami warga MBR maupun eksekutif perbankan.
- Hindari jargon pemasaran kosong seperti "bertenaga AI tercanggih", "revolusioner", atau "tanpa celah". Gunakan istilah fungsional yang spesifik: *Deteksi Foto Duplikat*, *Saran Klasifikasi Kerusakan*, *Hitung Mundur Masa Retensi*, *Skor Mutu Developer*.
- Jangan menyalahkan penghuni atau menuduh developer secara sepihak. Gunakan label objektif berbasis bukti: `Terindikasi Kemiripan 94%`, `Melewati Batas SLA`, `Menunggu Verifikasi Penghuni`.
- Dilarang menggunakan tanda baca *em dash* di seluruh teks antarmuka. Gunakan titik dua, koma, tanda kurung, atau tanda hubung biasa.
- Semua angka portofolio pada tampilan awal wajib diberi konteks yang jujur sebagai **Data Simulasi Pilot** (bukan klaim statistik nasional fiktif).

## Batasan ruang lingkup MVP (Non-goals)
- Tidak memerlukan login berbayar, OTP SMS berbiaya, atau kunci API eksternal berbayar; seluruh alur harus langsung berjalan di browser statis.
- Tidak melakukan pencairan uang atau mutasi rekening bank secara langsung; sistem hanya menghasilkan status kelayakan verifikasi retensi dan skor risiko untuk tim analis BTN.
- Tidak menggantikan proses inspeksi pra-akad SiPetruk milik pemerintah.

## Pengalaman Juri & Kebutuhan Pitch Deck (wajib langsung jalan saat dibuka)
1. **Siap dalam sekali buka:** aplikasi langsung memuat data awal (*seed data*) realistis klaster perumahan subsidi mitra BTN lengkap dengan:
   - 1 unit aktif milik pembeli (`ID Konstruksi: SPK-2026-JB-04819`, `Sisa 74 dari 100 Hari Masa Retensi`),
   - beberapa titik cacat aktif di denah rumah tipe 36/60 (`#GK-2026-0142` Kritis P1, Mayor P2 menunggu verifikasi *Before/After*, Minor P3 selesai),
   - 1 kasus terdeteksi kemiripan foto `94%` dengan `#GK-2026-0089` untuk mendemonstrasikan fitur anti-duplikat,
   - data agregat 4 developer mitra dan 5 klaster proyek di Dashboard BTN.
2. **Pengalih Peran Instan (Role Switcher):** bilah kontrol demo memungkinkan perpindahan 1 klik antara **1. Portal Pembeli (PWA Mobile View)**, **2. Dashboard Developer**, dan **3. Dashboard Eksekutif BTN** guna mencakup seluruh 5 layar utama Slide 5 Pitch Deck.
3. **Panel Kontrol Simulasi Juri (Demo Mode):** menyediakan tombol pemicu deterministik:
   - `Majukan Waktu +7 Hari` dan `+30 Hari` (memperlihatkan perubahan warna indikator retensi `Teal -> Amber -> Merah` serta tiket yang melanggar SLA secara otomatis),
   - `Simulasi Foto Duplikat (94%)` (memicu peringatan bukti foto daur ulang),
   - `Mode Offline Lapangan` (mendemonstrasikan antrean laporan lokal di perangkat),
   - `Reset Data Demo` (mengembalikan seluruh state ke kondisi awal).
4. Seluruh siklus hidup dari pindai/buka Paspor Rumah, lapor cacat 3 langkah di denah, tindak lanjut developer, komparasi *Before/After*, hingga pembaruan Skor Mutu Developer di BTN dapat didemonstrasikan di bawah **3 menit**.
