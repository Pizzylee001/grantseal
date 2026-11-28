# GrantSeal

**Live-web-audited grant and hackathon disbursement desk on Solana.**

**Live Deployment:** https://grantseal-alpha.vercel.app

GrantSeal turns micro-grant judging and milestone payouts into one verifiable workflow. Organizers define machine-verifiable rubric clauses and a Solana Devnet tranche budget. Builders onboard with a Solana payout wallet via Pollar (email or social login) or Phantom and submit a live demo URL plus a public GitHub repository. Firecrawl scrapes both pages and grades every clause with quoted evidence. ElevenLabs synthesizes a 20-second English or Spanish reviewer brief grounded strictly in those verdicts. When a clause fails, the reviewer requests a fix; the builder updates their deployment and triggers a v2 re-crawl that stores a side-by-side revision diff in Supabase. Once all required clauses pass, the organizer seals the submission and disburses Devnet SOL with an atomic SPL Memo carrying the canonical SHA-256 evidence digest, producing a public cryptographic receipt anyone can verify against Solana RPC.

![GrantSeal Overview Desk showing the 4-stage pipeline, active rounds, live audited specimen, and environment readiness](docs/screenshots/overview-desktop.png)

## Why GrantSeal Exists

Hackathon organizers, university labs, and Solana Superteam chapters still review spreadsheets full of broken demo links by hand, ask builders for fixes across scattered chat threads, and copy-paste wallet addresses into Phantom with no durable record of what actually passed. GrantSeal owns the multi-step state between submission, live web verification, spoken triage, revision diffing, and on-chain settlement so every disbursed SOL tranche links permanently to its audited evidence digest.

## Product Walkthrough & Screenshots

### 1. Reviewer Triage Desk (`/rounds/[id]`)

The primary operational workspace splits `7 / 5` on desktop. On the left, reviewers inspect Firecrawl live scrapes, clause-by-clause pass/fail quotes, side-by-side `v1` vs `v2` revision diffs highlighting newly fixed clauses, and the deterministic canonical SHA-256 digest. On the right, the Carbon ElevenLabs Tape Deck generates and plays cached English or Spanish reviewer briefs above the Notary Stamp & Payout pad.

![GrantSeal Reviewer Triage Desk with v1 to v2 Firecrawl diffs, Carbon ElevenLabs Tape Deck, and Solana Notary Stamp pad](docs/screenshots/triage-desk-desktop.png)

### 2. Round & Verifiable Rubric Builder (`/rounds/new`)

Organizers configure the round budget, per-submission SOL tranche size, organizer signer wallet, Solana Devnet vault address (with live RPC balance lookup), and machine-verifiable rubric clauses (`http_live`, `solana_reference`, `has_license`, `contains_any`, `contains_all`, `min_words`).

![GrantSeal Round Builder with Solana Devnet vault configuration and verifiable rubric clause composer](docs/screenshots/round-builder-desktop.png)

### 3. Builder Submission & Revision Portal (`/apply/[id]`)

Builders connect an embedded Solana wallet with Pollar (email or social login), link Phantom/Solflare via Wallet Standard, or enter a Solana Devnet address directly. Submitting a live demo URL and public GitHub repo triggers immediate parallel Firecrawl auditing. If a reviewer requests a fix, builders open the revision view, update their URLs or repo, and run `Re-Verify & Diff` to produce snapshot `v2`.

![GrantSeal Builder Portal with Pollar/Solana wallet onboarding and live rubric clause checklist](docs/screenshots/builder-portal-desktop.png)

### 4. Public Disbursement Ledger & Cryptographic Receipts (`/ledger`, `/receipts/[id]`)

Every sealed payout appears in the URL-synced Public Disbursement Ledger (`?q=` and `?roundId=`). GrantSeal never fabricates synthetic payouts; before the first Devnet settlement runs, the ledger shows an explicit empty state pointing straight to the Triage Desk. Each sealed payout generates an archival receipt at `/receipts/[code]` where anyone can click **Verify SHA-256 & Solana RPC** to recompute the canonical evidence hash and confirm the transaction directly on Solana Devnet.

![GrantSeal Public Disbursement Ledger with URL-synced search and honest empty state](docs/screenshots/public-ledger-desktop.png)

### 5. Responsive Mobile Layout (`375px`)

The `216px` Left Index Spine collapses into a `60px` header and slide-out Sheet drawer below `1024px`. Every screen is verified with zero horizontal overflow at `375px`, `768px`, `1024px`, and `1440px`.

<p align="center">
  <img src="docs/screenshots/triage-desk-mobile.png" alt="GrantSeal Reviewer Triage Desk rendered at 375px mobile width" width="320" />
</p>

## System Architecture

```mermaid
flowchart LR
  Builder["Builder (/apply/[id])"] -->|Pollar or Phantom Wallet + URLs| API["Next.js 16 Route Handlers"]
  API -->|Parallel scrape| FC["Firecrawl v2 API"]
  FC -->|Markdown + Links| Engine["Deterministic Rubric Engine + SHA-256"]
  Engine -->|Snapshot v1 / v2 Diff| DB["Supabase Postgres + Storage (RLS)"]
  Reviewer["Reviewer (/rounds/[id])"] -->|Request EN / ES Brief| EL["ElevenLabs TTS (eleven_multilingual_v2)"]
  EL -->|Cached MP3| DB
  Reviewer -->|Seal & Disburse| SOL["Solana Devnet (Transfer + SPL Memo SHA-256)"]
  SOL -->|Confirmed Signature| DB
  Public["Public Verifier (/receipts/[id])"] -->|Recompute Hash + RPC Lookup| SOL
```

## Partner Integrations

| Integration | Role in GrantSeal | Implementation Files | Unconfigured Local Behavior |
| :--- | :--- | :--- | :--- |
| **Solana** (`@solana/web3.js` + Anchor) | Live Devnet vault balance lookup, atomic `SystemProgram.transfer` + SPL Memo v2 (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) attestation, live RPC signature verifier, plus Anchor PDA vault crate | `lib/solana/settlement.ts`, `programs/grantseal/src/lib.rs` | Reads Devnet RPC live; prompts browser wallet signing or `SOLANA_TREASURY_SECRET_KEY` when disbursing |
| **Pollar** (`@pollar/react`, `@pollar/core`, `@pollar/solana-wallet-standard-adapter`) | Embedded email/social Solana wallets and Solana Wallet Standard adapters for builders and organizers | `components/providers/pollar-provider.tsx` | Falls back cleanly to Phantom/Solflare browser wallets or direct Devnet address input |
| **Firecrawl** (`@mendable/firecrawl-js`) | Parallel v2 `.scrape(url, { formats: ['markdown', 'links'] })` live auditing with SSRF host validation | `lib/audit/firecrawl.ts`, `lib/audit/engine.ts` | Falls back to direct HTTP read and labels snapshots `direct_fallback` |
| **ElevenLabs** (`eleven_multilingual_v2`) | Synthesizes 20-second English and Spanish reviewer briefs grounded strictly in Firecrawl clause results and caches MP3s | `lib/audio/elevenlabs.ts`, `components/grantseal/audio-tape-deck.tsx` | Generates and displays the verified EN/ES transcript labeled `Transcript Only (No API Key)` |
| **Supabase** (`@supabase/supabase-js`) | Postgres persistence across 6 tables with forced Row Level Security plus `audio-briefs` Storage bucket | `supabase/migrations/20261128000001_grantseal_schema.sql`, `lib/db/store.ts` | Falls back to local `.grantseal-local-store.json` and labels storage mode in the header |

## Solana On-Chain Settlement & Anchor Program

1. **Live Devnet Settlement (`lib/solana/settlement.ts`):**
   - Executes a single atomic Solana Devnet transaction combining `SystemProgram.transfer` (payout lamports to the builder wallet) and an SPL Memo v2 instruction containing `GRANTSEAL:v1|receipt=<code>|round=<slug>|sub=<id>|v=<version>|sha256=<64-hex-digest>`.
   - Supports both **client-signed browser settlement** (via Pollar `sendPayment({ chain: 'SOLANA', destination, amount: lamports })` or Phantom/Solflare `signAndSendTransaction`) and **server treasury settlement** via `SOLANA_TREASURY_SECRET_KEY`.
   - Verifies confirmed transactions directly against Solana Devnet RPC (`getParsedTransaction`) on `/api/receipts/[id]/verify`.
2. **Anchor PDA Escrow Crate (`programs/grantseal/src/lib.rs`):**
   - Defines `RoundVault` and `DisbursementReceipt` PDAs with four instructions: `initialize_round`, `fund_round`, `attest_and_disburse` (storing the 32-byte `evidence_sha256` digest on-chain and emitting `TrancheSealedEvent`), and `reclaim_unspent`.

## Database Schema & Security (Supabase Postgres)

The migration at `supabase/migrations/20261128000001_grantseal_schema.sql` provisions six tables using `timestamptz`, `numeric(18, 9)` for SOL amounts, explicit foreign-key indexes, and Row Level Security enabled and forced (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) on every table:

- `rounds`: Grant round metadata, organizer wallet, vault address, total budget, disbursed total, tranche size.
- `rubric_clauses`: Ordered machine-verifiable clauses bound to each round.
- `submissions`: Builder identity, Pollar/Solana payout wallet, demo/repo URLs, lifecycle status, reviewer feedback, current snapshot version.
- `crawl_snapshots`: Versioned Firecrawl crawl outputs, clause verdicts, `v(N)` vs `v(N-1)` diffs, canonical payload JSONB, and `evidence_sha256`.
- `audio_briefs`: Cached EN/ES scripts and Supabase Storage MP3 URLs keyed by `(submission_id, snapshot_version, language)`.
- `disbursements`: Immutable sealed payout receipts linking `receipt_code`, `evidence_sha256`, `solana_tx_signature`, and `attestation_memo`.

Public read-only transparency policies allow auditing the ledger without exposing write access; all mutations execute through validated Next.js server Route Handlers using server-only credentials.

## API Reference

| Method & Route | Purpose |
| :--- | :--- |
| `GET /api/health` | Reports live readiness for Supabase, Firecrawl, ElevenLabs, Pollar, and Solana Devnet RPC/treasury |
| `GET /api/rounds` | Lists grant rounds with clauses and submission summaries |
| `POST /api/rounds` | Validates with Zod and creates a new grant round and rubric clauses |
| `GET /api/rounds/[id]` | Loads a hydrated round by UUID or slug along with live Devnet vault balance |
| `POST /api/rounds/[id]/submissions` | Validates public URLs, runs parallel Firecrawl scrapes, computes SHA-256 digest, and saves snapshot `v1` |
| `POST /api/submissions/[id]/reverify` | Re-crawls updated URLs, diffs against the prior snapshot, and stores snapshot `v(N+1)` |
| `POST /api/submissions/[id]/request-fix` | Stores reviewer feedback and moves submission status to `revision_requested` |
| `POST /api/submissions/[id]/brief` | Generates or loads cached EN/ES ElevenLabs MP3 audio brief and transcript |
| `POST /api/submissions/[id]/disburse` | Verifies passing clauses, confirms client-signed or treasury-signed Devnet payout, and records receipt |
| `GET /api/ledger` | Returns public disbursement ledger filtered by `q`, `roundId`, and `cluster` |
| `GET /api/receipts/[id]` | Fetches full receipt, snapshot evidence, and cached audio briefs by UUID or receipt code |
| `POST /api/receipts/[id]/verify` | Recomputes canonical SHA-256 hash and queries Solana Devnet RPC to confirm signature and memo |

## Design System

The approved design specification lives in `DESIGN.md` and implements a light **Cold Titanium Architectural Press** aesthetic:

- **Palette:** Cold Titanium Silver ground (`#E8EBF0`), Brushed Chrome plates (`#FAFBFD`), Recessed Diff wells (`#DCE1EA`), Carbon Graphite contrast blocks (`#151922`), and a single Archival Crimson Notary Seal accent (`#A31632`). Every text/surface pair verifies above WCAG AA (`5.88:1` minimum on status pills, `7.46:1` on Crimson Stamp CTAs, `15.28:1` to `17.64:1` on primary ink).
- **Typography:** `Outfit` (display headings), `Rubik` (UI and body copy), and `JetBrains Mono` (`tabular-nums` strictly for SOL balances, hashes, wallets, and timestamps), loaded via `next/font/google`.
- **Signature Element:** Circular `88px` geometric SVG Notary Seal emblem (`components/grantseal/notary-seal.tsx`) with a `300ms` physical stamp animation on payout confirmation and immediate static fallback under `prefers-reduced-motion: reduce`.

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

| Variable | Scope | Required? | Purpose |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client + Server | For Supabase | Project URL from Supabase Settings -> API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + Server | For Supabase | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | For Supabase | Used strictly in Next.js Route Handlers for verified writes and Storage uploads |
| `FIRECRAWL_API_KEY` | Server only | For live scraping | Firecrawl v2 API key |
| `ELEVENLABS_API_KEY` | Server only | For live MP3 TTS | ElevenLabs API key (`eleven_multilingual_v2`) |
| `ELEVENLABS_VOICE_ID_EN` | Server only | Optional | Override default English voice ID |
| `ELEVENLABS_VOICE_ID_ES` | Server only | Optional | Override default Spanish voice ID |
| `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY` | Client + Server | For Pollar | Pollar publishable application key (Solana Devnet enabled) |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Client + Server | Optional | Defaults to `https://api.devnet.solana.com` |
| `NEXT_PUBLIC_SOLANA_CLUSTER` | Client + Server | Optional | `devnet` (default) or `mainnet-beta` |
| `SOLANA_TREASURY_SECRET_KEY` | Server only | Optional | Funded Devnet keypair (base58 or JSON array) for 1-click server payouts; omit to sign payouts in-browser with Pollar or Phantom |

If using Supabase, execute `supabase/migrations/20261128000001_grantseal_schema.sql` once in the Supabase SQL Editor.

### 3. Run locally

```bash
npm run dev
```

Open `http://localhost:3000`.

## Verification & Testing

```bash
# Run deterministic audit, diff, ElevenLabs, Solana, and store unit tests
npx vitest run

# Run ESLint
npm run lint

# Build production Next.js 16 bundle
npm run build
```

## Deploying to Vercel

1. Import `Pizzylee001/grantseal` in Vercel (Next.js framework preset is detected automatically).
2. Add the environment variables from the table above in **Project Settings -> Environment Variables** (never commit `.env.local`).
3. Deploy and visit `/api/health` to confirm every connected integration reads `true`.

## Repository Structure

```text
grantseal/
├── app/
│   ├── api/                 # Zod-validated Next.js 16 Route Handlers
│   ├── apply/[id]/          # Builder Submission & Revision Portal
│   ├── ledger/              # Public Disbursement Ledger
│   ├── receipts/[id]/       # Cryptographic Archival Receipt & Verifier
│   ├── rounds/new/          # Round & Verifiable Rubric Builder
│   ├── rounds/[id]/         # Reviewer Triage Desk
│   ├── globals.css          # Approved Cold Titanium + Crimson design tokens
│   ├── layout.tsx           # Root layout, next/font, Pollar provider, AppShell
│   └── page.tsx             # Entry Overview & 4-stage pipeline
├── components/
│   ├── grantseal/           # TriageDesk, AudioTapeDeck, NotarySeal, LedgerView, ReceiptPlate
│   ├── providers/           # Unified Pollar + Solana Wallet Standard provider
│   └── ui/                  # shadcn/ui Radix primitives
├── docs/screenshots/        # Verified desktop and mobile screenshots
├── lib/
│   ├── audio/               # Grounded EN/ES script composer + ElevenLabs TTS client
│   ├── audit/               # Rubric clause evaluator, SHA-256 digester, Firecrawl v2 client
│   ├── db/                  # Dual Supabase Postgres+Storage and local preview store
│   ├── solana/              # Devnet balance, SPL Memo settlement, and RPC verifier
│   └── types.ts             # Core domain TypeScript interfaces
├── programs/grantseal/      # Anchor Rust PDA escrow and receipt attestation crate
├── supabase/migrations/     # Postgres schema, FK indexes, RLS policies, Storage bucket
├── tests/                   # Vitest TDD suite
└── DESIGN.md                # Approved design system source of truth
```
