---
name: GrantSeal Design System
surface_mode: operate-primary-with-persuade-entry
design_read: "Reading this as: a multi-page grant audit and Solana tranche disbursement workspace (Operate primary, Persuade entry) for university hackathon organizers, Superteam chapter leads, and student builders, with a cold-titanium architectural press and physical crimson notary-seal visual language, leaning toward brushed silver-smoke plates, carbon graphite framing, and one archival wax-crimson seal accent, dials ENERGY 2 / RHYTHM 3 / MOTION 2 (01 dials: VARIANCE 8 / MOTION 5 / DENSITY 6)."
dials:
  energy: 2
  rhythm: 3
  motion_antislop: 2
  variance: 8
  motion_01: 5
  density: 6
theme: light-cold-titanium
tokens:
  colors:
    ground: "#E8EBF0"
    surface: "#FAFBFD"
    surface_recessed: "#DCE1EA"
    ink_primary: "#12151C"
    ink_secondary: "#464E5E"
    ink_inverse: "#FAFBFD"
    carbon_stage: "#151922"
    accent_crimson: "#A31632"
    accent_crimson_hover: "#821127"
    accent_crimson_tint: "#FBECEF"
    border_hairline: "#C5CCD8"
    border_strong: "#8C96A8"
    status_pass: "#11694E"
    status_pass_bg: "#E6F4EF"
    status_fail: "#A31632"
    status_fail_bg: "#FBECEF"
    status_revision: "#8A4B08"
    status_revision_bg: "#FEF4E4"
  typography:
    display:
      fontFamily: "Outfit, system-ui, sans-serif"
      weights: [600, 700, 800]
      letterSpacing: "-0.03em"
    body:
      fontFamily: "Rubik, system-ui, sans-serif"
      weights: [400, 500, 600]
      lineHeight: 1.55
    mono:
      fontFamily: "JetBrains Mono, ui-monospace, monospace"
      weights: [400, 500]
      fontVariantNumeric: "tabular-nums"
  radius:
    plate: "4px"
    nested_well: "2px"
    control: "4px"
    seal_stamp: "9999px"
  motion:
    ease_out: "cubic-bezier(0.23, 1, 0.32, 1)"
    ease_in_out: "cubic-bezier(0.77, 0, 0.175, 1)"
    press_ms: 120
    ui_ms: 190
    stamp_ms: 300
---

# GrantSeal Design System (Approved Source of Truth)

## 1. Visual Theme and Atmosphere
- **Design Read:** Multi-page grant audit and Solana tranche disbursement workspace (Operate primary, Persuade entry) for university hackathon organizers, Superteam chapter leads, and student builders, with a cold-titanium architectural press and physical crimson notary-seal visual language.
- **Theme:** Light cold-titanium daylight theme (`#E8EBF0` drafting ground, `#FAFBFD` chrome plates, `#151922` Carbon contrast blocks, `#A31632` Archival Crimson Seal accent). No decorative dark-mode toggle.
- **Background Treatment:** Three-layer brushed titanium surface (`#E8EBF0` base, directional `128deg` brushed aluminum sheen plus localized crimson warmth glow behind the focal Seal Stage, and fixed `pointer-events-none` micro-stipple texture at `0.025` opacity).

## 2. Color Palette and Roles
- `--ground` `#E8EBF0`: Base titanium drafting ground.
- `--surface` `#FAFBFD`: Elevated chrome-white dossier plates and controls.
- `--surface-recessed` `#DCE1EA`: Recessed diff wells, input troughs, active index rows.
- `--ink-primary` `#12151C`: Display headings, body copy, strong active borders (15.4:1 on ground, 17.5:1 on plate).
- `--ink-secondary` `#464E5E`: Helper copy, metadata, inactive navigation (6.8:1 on ground, 7.9:1 on plate).
- `--carbon-stage` `#151922`: Sequential 4-step pipeline ribbon and ElevenLabs Audio Tape Deck (17.1:1 with `#FAFBFD`).
- `--accent-crimson` `#A31632` / hover `#821127`: Single deliberate accent for the physical Notary Seal, primary Stamp CTA, and active selection indicators (7.4:1 / 9.8:1 with `#FAFBFD`).
- `--status-pass` `#11694E` on `#E6F4EF`, `--status-fail` `#A31632` on `#FBECEF`, `--status-revision` `#8A4B08` on `#FEF4E4`: Always paired with icon and text label.

## 3. Typography Rules
- Load via `next/font/google` in `app/layout.tsx` (`Outfit`, `Rubik`, `JetBrains_Mono`, `display: 'swap'`).
- Display: `Outfit` 700/800, tracking `-0.03em`, `text-wrap: balance`.
- Body: `Rubik` 400/500/600, `16px` base, line-height `1.55`, max measure `68ch`.
- Machine data only: `JetBrains Mono` 400/500, `tabular-nums`, `overflow-wrap: anywhere` inside `min-w-0` containers.
- Zero kickers or wide-track eyebrows above headings. Zero em dashes.

## 4. Component Stylings
- Primary Stamp Button: `#A31632` fill, `#FAFBFD` text, `4px` radius, `border-b-2 border-[#590A1A]`, `min-h-11`, `:active` scale `0.97` (`120ms`). One primary CTA per screen.
- Secondary Steel Button: `#FAFBFD` fill, `1px solid #8C96A8`, `#12151C` text, `4px` radius, `min-h-11`.
- Audit Clause Rows: Sharp-ruled rows with status icon + text, Firecrawl quoted excerpt, and side-by-side `v1` vs `v2` diff wells.
- Carbon ElevenLabs Tape Deck: `#151922` container, Play/Pause (`44x44px`), `EN / ES` switcher, segmented scrubber, `tabular-nums` clock, synced transcript, visible `elevenlabs.io` credit.
- Circular Archival Crimson Notary Seal: `88x88px` geometric SVG emblem reserved exclusively as the single circular motif.

## 5. Layout Principles and Route Inventory
- Desktop (`>= 1024px`): Persistent `216px` Cold-Silver Left Index Spine (`Overview`, `Triage Desk`, `New Round`, `Public Ledger`, Devnet indicator, docked Pollar Wallet control). Collapses to a `60px` mobile header + drawer below `1024px`.
- Routes:
  1. `/` Entry & Active Rounds Overview
  2. `/rounds/new` Round & Solana Vault Builder
  3. `/rounds/[id]` Reviewer Triage Desk
  4. `/apply/[id]` Builder Submission & Revision Portal
  5. `/ledger` and `/receipts/[id]` Public Disbursement Ledger & Cryptographic Receipt

## 6. Depth and Elevation
- `1px solid #C5CCD8` (and `#12151C` on active plates) for structural boundaries; directional metallic inset highlight + crisp lift shadow for elevated plates.
- Sharp concentric radii: `4px` outer plate -> `2px` recessed inner well -> `4px` controls; `9999px` strictly for the circular Notary Seal.

## 7. Do's and Don'ts
- Do: Real states (empty, loading, error, success), WCAG AA+ contrast, visible focus rings, `prefers-reduced-motion`, Phosphor icons (`1.5px`), honest labeling of any sample state.
- Don't: Zero cream/terracotta, forest/cobalt, purple gradients, dark dashboard shells, eyebrows above headings, 3-equal-card rows, emojis as icons, `transition: all`, `scale(0)` entrances, or em dashes.

## 8. Responsive Behavior
- Tested at `375px`, `768px`, `1024px`, `1440px`. Zero horizontal overflow; `>= 44x44px` tap targets; asymmetric splits collapse to single column below `768px`.

## 9. Signature, Motion, and Depth
- Motion tier: Standard (`ENERGY 2 / RHYTHM 3 / MOTION 2`).
- Entrance: Horizontal registration slide (`translateX(-8px) -> 0`, `scale(0.985) -> 1`, `opacity: 0 -> 1`, `220ms`, `cubic-bezier(0.23, 1, 0.32, 1)`).
- Signature moment: Crimson Notary Seal Stamp (`scale(1.22) rotate(-10deg)` -> `scale(1) rotate(-3deg)` + concentric SVG stroke draw over `300ms`) when Solana confirms the Devnet payout.
- 3D/WebGL: `None` (high-trust operational audit & settlement desk). Reduced motion snaps directly to final state.
