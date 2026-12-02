---
name: GaransiKu
description: Paspor Rumah for subsidized homes, printed as the cluster siteplan in BTN's three inks.
colors:
  btn-blue: "#0057FF"
  btn-blue-deep: "#0047D1"
  btn-red: "#E30613"
  btn-red-deep: "#BC0510"
  btn-red-ink: "#970611"
  paper-white: "#FFFFFF"
  plan-ink: "#0A1E52"
  plan-ink-soft: "#3B4F80"
  plan-ink-muted: "#5D6E99"
  siteplan-paper: "#F3F6FD"
  plot-tint: "#E3EBFF"
  blue-wash: "#EEF3FF"
  kerb-line: "#C6D3F2"
  red-wash: "#FFF1F1"
typography:
  display:
    fontFamily: "Barlow Condensed, Atkinson Hyperlegible, sans-serif"
    fontSize: "60px"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.005em"
  headline:
    fontFamily: "Barlow Condensed, Atkinson Hyperlegible, sans-serif"
    fontSize: "46px"
    fontWeight: 700
    lineHeight: 1.02
  title:
    fontFamily: "Barlow Condensed, Atkinson Hyperlegible, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.3
  data:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 500
    fontFeature: "tnum"
rounded:
  stamp: "2px"
  control: "4px"
  sheet: "6px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  section: "80px"
components:
  button-primary:
    backgroundColor: "{colors.btn-blue}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "12px 24px"
  button-primary-hover:
    backgroundColor: "{colors.btn-blue-deep}"
  button-confirm:
    backgroundColor: "{colors.plan-ink}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.control}"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.btn-blue-deep}"
    rounded: "{rounded.control}"
    height: "44px"
  badge-p1:
    backgroundColor: "{colors.btn-red}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.stamp}"
  badge-p2:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.btn-red-deep}"
    rounded: "{rounded.stamp}"
  badge-p3:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.btn-blue-deep}"
    rounded: "{rounded.stamp}"
  paspor-card:
    backgroundColor: "{colors.btn-blue}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.control}"
  sheet:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.plan-ink}"
    rounded: "{rounded.stamp}"
---

# Design System: GaransiKu

## Overview

**Creative North Star: "The Brochure Siteplan"**

GaransiKu is drawn as the colored lot map every subsidized-home buyer sees on the marketing office wall: numbered kavling along white roads, a park in dot screen, a compass, a scale bar and a boxed legend. Every unit is a plot, and its warranty and defect status is how that plot is printed. The landing page opens on that siteplan; the three workspaces use the same printed vocabulary at operating density.

The system is printed in two inks on white, the three BTN logo colours (owner's binding choice): blue carries structure and action, red is reserved for the buyer's own plot, Kritis P1 and SLA breach, white is the paper. Every other value is a tint or shade of the blue. Surfaces are flat sheets separated by ink rules, never glass, gradients or glow.

Density follows the surface: the landing page is generous and bold; the developer and BTN consoles are compact, ruled and quiet, with colour doing status work only.

**Key Characteristics:**
- Blue-tinted siteplan paper, white sheets, navy hairline and 1.5px ink rules.
- Condensed uppercase display type, highly legible body text, mono for IDs and numbers.
- Near-square corners (2-6px) throughout.
- Status told by fill weight and label, never by hue alone.
- One authored motion: plots and pins reprint with a short ink fade when their state changes.

## Colors

Two inks and paper. Blue builds, red warns, white holds.

### Primary
- **BTN Blue** (btn-blue): primary buttons, links, active tabs, the Paspor Rumah card ground, P3 outlines, blue hatch for active-ticket plots.
- **Deep BTN Blue** (btn-blue-deep): hover for primary actions, blue text on white and on blue washes (P3, on-track, done).

### Secondary
- **BTN Red** (btn-red): the buyer's own plot ("Unit Anda"), Kritis P1 fills, SLA-breached badges, offline status, the focus ring on controls.
- **Deep Red** (btn-red-deep) and **Red Ink** (btn-red-ink): red text on white or on the red wash (P2 labels, duplicate-photo warnings, approaching-SLA).

### Neutral
- **Plan Ink** (plan-ink): body text, headings, every structural rule and outline, the "Unit Anda" tag, confirm buttons.
- **Soft Ink** (plan-ink-soft) and **Muted Ink** (plan-ink-muted): secondary text and road labels; muted ink is the lightest blue allowed for readable text.
- **Siteplan Paper** (siteplan-paper): page ground. **Plot Tint** (plot-tint): monitored plots with no active ticket. **Blue Wash** (blue-wash) and **Red Wash** (red-wash): selected rows and alert panels. **Kerb Line** (kerb-line): hairline dividers inside sheets.

### Named Rules
**The Three Inks Rule.** Only BTN blue, BTN red and white, plus the blue-derived tints and shades above. Tailwind's stock hue scales are remapped in `src/styles/global.css`, so slate, teal, emerald, green and indigo print blue, and rose and amber print red. Never add green, amber, teal or purple.

**The Red Is Reserved Rule.** Red marks the buyer's own plot, Kritis P1, SLA breach and duplicate-photo suspicion. It is never decoration and never a statistic's accent colour.

**The Not By Colour Alone Rule.** BTN blue and BTN red have nearly equal luminance. Every status pairs its colour with a fill weight (solid, outline, hatch, tint) and a printed label (P1, P2, P3, "Melewati SLA").

## Typography

**Display Font:** Barlow Condensed (with Atkinson Hyperlegible)
**Body Font:** Atkinson Hyperlegible (with system-ui)
**Label/Mono Font:** JetBrains Mono

**Character:** Brochure and signboard lettering for headings, a face designed for low-vision readers for everything people read, and a mono face only for codes, IDs, timestamps and measurements.

### Hierarchy
- **Display** (700, 36px mobile to 60px desktop, 0.95): the landing h1, set uppercase.
- **Headline** (700, 34px to 46px, 1.02): section headings, uppercase. Workspace h1s use 34-44px.
- **Title** (700, 20-30px, 1.15): card and sheet titles, scorecard developer names, plot detail headings.
- **Body** (400, 16-17px, 1.6): paragraphs, capped near 60ch.
- **Label** (700, 12-13px): field labels and stamp badges. Field labels may use the display face at 15px uppercase.
- **Data** (500-600, 11-20px, tabular): SiPetruk IDs, ticket numbers, timestamps, countdowns. Large numbers (scores, retention days, KPIs) use the display face at 34-52px with tabular figures.

### Named Rules
**The Tabular Rule.** Every SLA timer, retention day count, similarity percentage and score uses tabular figures.

## Layout

A 12-column grid inside a 1280px container (`max-w-7xl`, 16-32px gutters). The landing hero is one bordered siteplan sheet: the legend column (5 columns) holds the h1, actions and key; the map takes 7 columns across both legend rows. Below `sm` the order becomes h1 and action, then the map cropped to blocks A and B, then the intro, role shortcuts and key, so the map is visible without horizontal scrolling. Facts and plot details follow as ruled tables rather than card rows. Sections are separated by 1.5px ink rules with 64-80px vertical padding. The buyer PWA is a 430px column with a docked bottom tab bar; on desktop it sits framed by ink borders.

## Elevation & Depth

Flat. Depth comes from ink rules and paper tone, not shadows: sheets are white on blue paper, separated by 1px kerb lines inside and 1.5px plan-ink rules outside. Small offset shadows (`0 2px 4px` to `0 8px 20px`, navy at 12-45%) appear only on things that float: the toast, open dialogs, map pins.

### Named Rules
**The Printed Sheet Rule.** If a surface would need a blur or a glow to read as separate, give it a rule instead.

## Shapes

Near-square: 2px for stamps, badges and plots, 4px for buttons, inputs and the Paspor card, 6px maximum for larger sheets. Pins on the floorplan are 30px square stamps with a 2.5px border. Dots and pills are reserved for small count markers; controls are rectangles.

## Components

### Buttons
- **Shape:** gently squared (4px), 44-48px tall.
- **Primary:** solid BTN blue with white bold text; hover deepens to deep blue; press nudges down 1px.
- **Confirm:** solid plan ink with white text, for decisive acts such as "Terima & Tutup" and "Tindak Lanjuti di Simulasi".
- **Outline:** white with a light blue border and deep blue text; hover fills with the blue wash.
- **Focus:** 2px red outline at 2px offset on every interactive element.

### Chips (status stamps)
- **Style:** 2px corners, 1px border, bold 12px label.
- **State:** P1 solid red with white text; P2 white with red border and deep red text; P3 white with blue border and deep blue text; done uses the blue wash. SLA badges follow the same weights (breached is solid red).

### Cards / Containers
- **Corner Style:** 4px.
- **Background:** white on siteplan paper.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px kerb line; 1.5px plan ink for sheets that frame a whole region.
- **Internal Padding:** 16-24px.

### Inputs / Fields
- **Style:** white field, 1px ink-tinted border, 5px corners, 44px minimum height, blue caret and accent colour.
- **Focus:** red 2px outline.

### Navigation
- **Landing header:** white with a 1.5px ink rule below; logo is a four-plot mark with one red plot; links are bold secondary ink that turn blue and underline on hover.
- **Simulation header:** role tabs as rectangles; the active role is primary blue. The demo control strip sits on siteplan paper below a 1.5px rule.
- **Buyer tab bar:** docked full-width strip with ink top rule; the active tab gets a blue wash and a 4px blue rule that slides between cells.

### Cluster Siteplan (signature)
Blocks A-D of 16 plots along white roads with kerb hairlines, a dot-screen park, a public facility, gate, compass and scale bar (`src/ui/siteplan/ClusterSiteplan.tsx`). Plot fills: the buyer's plot solid red with a navy outline and a navy leader tag carrying its retention days and pin count; Kritis P1 solid red printed "P1"; active tickets in blue hatch; monitored and clear in plot tint; unmonitored plots are white outlines labelled as illustration. Monitored plots are keyboard buttons. When a plot's status changes it reprints with a 520ms ink fade.

### Paspor Rumah card
A kavling certificate on solid BTN blue: title and SiPetruk link in the header, a white kavling code block, a ruled metadata grid, and a white retention panel with the remaining days in display type and a ruler bar ticked every 10 days (blue when healthy, red when low).

### Scale bar score
Developer quality scores print as a 0-100 scale bar with ticks at 60 and 80 instead of rings.

## Do's and Don'ts

### Do:
- **Do** print status with fill weight plus a label: solid red P1, red outline P2, blue outline P3, blue hatch for active plots.
- **Do** separate regions with 1.5px plan-ink rules and hairline kerb lines inside them.
- **Do** keep IDs, ticket numbers and timestamps in JetBrains Mono, and every count or timer tabular.
- **Do** label every simulated figure "Data Simulasi Pilot" and every assumption "Estimasi Hipotetis".

### Don't:
- **Don't** use any hue outside BTN blue, BTN red and white (no green, amber, teal, indigo or purple).
- **Don't** use glass, backdrop blur, gradients, glows or "AI shimmer" effects.
- **Don't** put eyebrow labels or kickers above headings.
- **Don't** use bouncing or overshooting motion; the only authored motion is the ink fade.
- **Don't** draw scores as rings or sparklines; use the scale bar.
- **Don't** write em dashes in UI copy or seed data.
