# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

GaransiKu is built for three roles in one ecosystem, and is presented to a fourth audience that decides its fate.

- **Pembeli rumah subsidi (MBR):** owners of FLPP/Tapera subsidized homes in the first months after BAST. Often on a phone, often in new peri-urban clusters with weak cellular signal. Their job: report a physical defect with a photo and a point on the floor plan, watch the retention countdown, and accept or reject the developer's repair by comparing before and after photos.
- **Developer mitra BTN:** site and after-sales teams managing a repair queue per cluster. Their job: triage by severity, assign a tukang, hit the SLA, upload proof of repair, and protect themselves from claims outside the warranty window or caused by owner renovation.
- **Eksekutif dan analis risiko BTN:** people deciding whether a developer's maintenance retention can be released and whether that developer gets the next Kredit Yasa Griya (KYG) quota. Their job: read quality per project and per developer, catch early warnings (spikes in structural defects, suspected duplicate photos).
- **Primary audience of this build: juri BTN Housingpreneur Batch 3 (2026),** from the BTN Housingpreneur committee, category Housing Innovation (Business Ideation, Mahasiswa). They open the deployed site (https://garansiku.vercel.app/), read the pitch on the landing page, then step into the three-role simulation. They must be able to walk the whole lifecycle in under 3 minutes.

## Product Purpose

GaransiKu turns a post-handover complaint about a subsidized home into a measurable repair ticket: tied to the unit's ID Konstruksi SiPetruk and BAST date, with photo evidence, a severity-based SLA, two-way closure, and aggregate quality data for BTN.

Pitch line: *Rumah subsidi yang tetap layak setelah dihuni.*

Success for this build: the judges understand the gap GaransiKu fills, believe the mechanism works by using it, and trust the numbers because every assumption is labeled. Pilot success metrics (later): waktu penanganan cacat, tingkat penyelesaian, kepuasan penghuni.

## Positioning

Government channels already exist to complain and to rate: SiPetruk and SiKumbang guard quality before akad; MBR Rating and Aku Huni (BP Tapera) collect ratings and self-reported occupancy; BENAR-PKP is a ticketed public complaint channel. GaransiKu complements them and does not replace them.

What it adds, per unit ID: a defect log with verified photo evidence, a warranty and retention countdown, a developer repair SLA with escalation, two-way closure that the developer cannot close alone, and aggregate quality data a bank can act on. The link from a single defect pin on a floor plan to BTN's retention-release decision is the claim neighboring products cannot make.

## Operating Context

- Lifecycle: BAST signed and unit passport activated by QR or SiPetruk ID, then field capture (offline queue if no signal, `capturedAt` locked at photo time), then photo fingerprint check and SLA triage, then developer repair and buyer confirmation, then Skor Mutu Developer feeding BTN's retention-release check.
- Severity tiers: Kritis P1 (struktural dan keselamatan, SLA 3 hari), Mayor P2 (fungsional, 7 hari), Minor P3 (estetika dan finishing, 14 hari).
- Judges use a demo control bar: role switcher (Pembeli PWA, Dashboard Developer, Dashboard Eksekutif BTN), `Majukan Waktu +7 Hari` / `+30 Hari`, `Simulasi Foto Duplikat (94%)`, `Mode Offline Lapangan`, `Reset Data Demo`.
- The pitch deck asks for five screens: scan QR or enter unit ID, defect report form (photo, floor-plan pin, category), ticket status timeline, developer dashboard (open tickets, SLA, resolution rate), BTN dashboard (quality map per project).
- Judging weights (Housing Innovation): relevansi masalah 15%, orisinalitas dan kesiapan wujud 25%, dampak 25%, skalabilitas dan replikasi 20%, kelayakan bisnis 15%.

## Capabilities and Constraints

- Existing stack: Vite, React 19, TypeScript strict, Tailwind CSS v4, lucide-react, inline SVG for floor plan, sparklines and gauges. No new external libraries without permission. Static app, deployed on Vercel.
- Business logic lives in pure `src/core` (reducer, selectors, verification) covered by Vitest and fast-check. UI work must not change `src/core` behavior.
- No paid login, SMS OTP, or paid external API. No real money movement: the system only produces retention-eligibility status and risk scores.
- Photo verification: 64-bit dHash with Hamming similarity; `>= 85%` is flagged `DUPLICATE_SUSPECTED`.
- Persistence in localStorage, offline queue in IndexedDB with fallback.
- Revenue model (planned): subscription per unit or per project paid by developers; later, an analytics dashboard for banks.
- Roadmap: month 1-2 MVP; month 3-5 pilot with 1 BTN partner developer, 50-100 units; month 6 onward evaluate and expand.
- Open: the official warranty or maintenance period for subsidized homes is not yet verified from regulation or PPJB. The 90-180 day range and the 100-day sample unit are working assumptions.

## Brand Commitments

- Name: GaransiKu. Product concept name: Paspor Rumah.
- Voice: clear, polite, plain Bahasa Indonesia that an MBR resident and a bank executive both understand. Use functional terms (Deteksi Foto Duplikat, Saran Klasifikasi Kerusakan, Hitung Mundur Masa Retensi, Skor Mutu Developer). No empty marketing words ("bertenaga AI tercanggih", "revolusioner", "tanpa celah").
- Neutral, evidence-based labels: never blame the resident or accuse the developer. Examples: `Terindikasi Kemiripan 94%`, `Melewati Batas SLA`, `Menunggu Verifikasi Penghuni`.
- No em dash anywhere in UI copy or seed data.
- No logo or official BTN brand assets are in the repo; do not imply BTN endorsement.
- Palette pinned by the owner (Dec 2026): only the three BTN logo colours, BTN blue, BTN red and white. Tints and shades of the blue may carry ink and secondary surfaces; no other hues (no green, amber, teal or indigo). Status must therefore never rely on colour alone: pair every colour with a text label, icon or pattern.
- Redesign constraint from the owner (Dec 2026): the current deployed look reads as AI-generated and should feel made by people. The redesign must keep the existing site structure (sections, order, flows, three-role workspaces, demo controls) and all functionality. The current visual treatment is evidence of what to move away from, not a reference.

## Evidence on Hand

Real, sourced in the pitch deck (`GaransiKu: Pitch Deck BTN Housingpreneur Batch 3`, Nov 29 2026). The deck itself says each source must be opened and re-checked before quoting:
- FLPP 2025 realisasi: 278.868 unit, Rp34,64 triliun (Bisnis.com).
- Backlog kualitas hunian 2026: 24,03% or about 18,01 juta rumah tangga; backlog kepemilikan 9,29 juta rumah tangga (BPS, Kontan).
- Menteri PKP findings: keramik mudah retak, sanitasi tidak optimal, about 14 pengembang bermasalah di Jabodetabek (IDN Times).
- Rumah subsidi built without a kitchen (Okezone); BP Tapera acknowledging some FLPP 2024 homes below standard.
- Early renovation of subsidized homes linked to wall cracks, roof leaks, poor materials (Seminar Ilmiah Arsitektur UMS).
- SiPetruk gate to SiKumbang (Medcom); MBR Rating (Detik); SiPetruk and Aku Huni (Bisnis.com); BENAR-PKP guide; DPR on quality as a performance indicator.

Simulated, must always be labeled as such:
- All seed data: unit `SPK-2026-JB-04819`, tickets `#GK-2026-0142`, `-0138`, `-0119`, `-0089`, 4 developers, 5 clusters, scores. Label: **Data Simulasi Pilot**.
- Impact calculator (`Biaya terhindar per tahun = N x p x k x e`): only N has a source. p (defect rate), k (cost saved by early repair), e (share handled early) are hypothetical, shown as low/medium/high scenarios and labeled **Estimasi Hipotetis**, with a reason per assumption.

Absent, never fabricate: testimonials, pilot results, partner developers by real name, BTN endorsement, user counts, measured savings.

## Product Principles

1. **Complement, never replace.** Every surface names the existing government channel and the specific gap GaransiKu fills after BAST.
2. **Evidence over accusation.** Status, photos, timestamps and similarity scores speak; the product never assigns blame by itself.
3. **Two-way by design.** No party closes a ticket alone; the buyer's confirmation is the closing act.
4. **Honest numbers.** Every figure carries its source or its label (Data Simulasi Pilot, Estimasi Hipotetis).
5. **Works where the houses are.** Low-signal clusters, cheap phones, and first-time reporters are the default case, not the edge case.

## Accessibility & Inclusion

- WCAG AA contrast; touch targets at least 44x44px; full keyboard operation (Tab, Enter, Escape closes sheets and drawers); respect `prefers-reduced-motion`; honest empty states when a filter returns nothing.
- `tabular-nums` on SLA timers, retention days, similarity percentages and scores.
- Language is Bahasa Indonesia (`lang="id"`), written for MBR residents with varied literacy and for bank executives at the same time.
