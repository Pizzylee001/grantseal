-- GrantSeal Postgres / Supabase Schema
-- Follows 03-backend-data.md: lowercase snake_case, timestamptz, numeric for money,
-- explicit FK indexes, and Row Level Security enabled on every exposed table.

create extension if not exists pgcrypto;

-- 1. Grant / hackathon rounds with Solana Devnet treasury metadata
create table if not exists public.rounds (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  organizer_wallet text not null,
  vault_address text not null,
  funding_tx_signature text,
  total_budget_sol numeric(18, 9) not null check (total_budget_sol > 0),
  disbursed_sol numeric(18, 9) not null default 0 check (disbursed_sol >= 0),
  tranche_amount_sol numeric(18, 9) not null check (tranche_amount_sol > 0),
  status text not null default 'open' check (status in ('open', 'paused', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rounds_status_created_idx on public.rounds (status, created_at desc);
create index if not exists rounds_organizer_wallet_idx on public.rounds (organizer_wallet);

-- 2. Machine-verifiable rubric clauses attached to each round
create table if not exists public.rubric_clauses (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  sort_order integer not null default 0,
  title text not null,
  target text not null check (target in ('demo_url', 'repo_url', 'either')),
  rule_type text not null check (rule_type in ('http_live', 'contains_any', 'contains_all', 'has_license', 'solana_reference', 'min_words')),
  rule_config jsonb not null default '{}'::jsonb,
  required boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists rubric_clauses_round_order_idx on public.rubric_clauses (round_id, sort_order);

-- 3. Builder submissions linked to a round and Pollar / Solana wallet
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  project_name text not null,
  builder_name text not null,
  builder_email text,
  builder_wallet text not null,
  wallet_provider text not null default 'pollar' check (wallet_provider in ('pollar', 'phantom', 'solflare', 'backpack', 'manual')),
  demo_url text not null,
  repo_url text not null,
  milestone_notes text not null default '',
  status text not null default 'pending_audit' check (status in ('pending_audit', 'audited_pass', 'audited_fail', 'revision_requested', 'disbursed')),
  reviewer_feedback text,
  current_version integer not null default 1,
  latest_evidence_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists submissions_round_status_idx on public.submissions (round_id, status, created_at desc);
create index if not exists submissions_builder_wallet_idx on public.submissions (builder_wallet);

-- 4. Versioned Firecrawl crawl snapshots and clause evaluation results
create table if not exists public.crawl_snapshots (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  version integer not null check (version >= 1),
  crawl_source text not null default 'firecrawl' check (crawl_source in ('firecrawl', 'direct_fallback')),
  demo_http_status integer,
  repo_http_status integer,
  demo_title text,
  repo_title text,
  demo_excerpt text,
  repo_excerpt text,
  clause_results jsonb not null default '[]'::jsonb,
  diff_from_previous jsonb not null default '[]'::jsonb,
  all_required_passed boolean not null default false,
  evidence_sha256 text not null,
  canonical_payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (submission_id, version)
);

create index if not exists crawl_snapshots_submission_version_idx on public.crawl_snapshots (submission_id, version desc);
create index if not exists crawl_snapshots_evidence_hash_idx on public.crawl_snapshots (evidence_sha256);

-- 5. Cached ElevenLabs spoken reviewer briefs per snapshot and language
create table if not exists public.audio_briefs (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  snapshot_version integer not null,
  language text not null check (language in ('en', 'es')),
  script_text text not null,
  audio_url text,
  storage_path text,
  duration_seconds integer,
  provider text not null default 'elevenlabs',
  created_at timestamptz not null default now(),
  unique (submission_id, snapshot_version, language)
);

create index if not exists audio_briefs_submission_idx on public.audio_briefs (submission_id, snapshot_version desc);

-- 6. On-chain Solana Devnet attested disbursement receipts
create table if not exists public.disbursements (
  id uuid primary key default gen_random_uuid(),
  receipt_code text not null unique,
  round_id uuid not null references public.rounds(id) on delete cascade,
  submission_id uuid not null unique references public.submissions(id) on delete cascade,
  snapshot_version integer not null,
  recipient_wallet text not null,
  amount_sol numeric(18, 9) not null check (amount_sol > 0),
  evidence_sha256 text not null,
  solana_tx_signature text not null unique,
  solana_cluster text not null default 'devnet',
  attestation_memo text not null,
  disbursed_by text not null,
  created_at timestamptz not null default now()
);

create index if not exists disbursements_round_created_idx on public.disbursements (round_id, created_at desc);
create index if not exists disbursements_recipient_idx on public.disbursements (recipient_wallet);

-- Row Level Security: public transparency read for audit ledger, server-role controlled writes
-- Application mutations run exclusively via verified Next.js Route Handlers using server credentials.
alter table public.rounds enable row level security;
alter table public.rounds force row level security;

alter table public.rubric_clauses enable row level security;
alter table public.rubric_clauses force row level security;

alter table public.submissions enable row level security;
alter table public.submissions force row level security;

alter table public.crawl_snapshots enable row level security;
alter table public.crawl_snapshots force row level security;

alter table public.audio_briefs enable row level security;
alter table public.audio_briefs force row level security;

alter table public.disbursements enable row level security;
alter table public.disbursements force row level security;

-- Public read-only transparency policies for anon and authenticated clients
drop policy if exists rounds_public_read on public.rounds;
create policy rounds_public_read on public.rounds
  for select to anon, authenticated
  using (true);

drop policy if exists rubric_clauses_public_read on public.rubric_clauses;
create policy rubric_clauses_public_read on public.rubric_clauses
  for select to anon, authenticated
  using (true);

drop policy if exists submissions_public_read on public.submissions;
create policy submissions_public_read on public.submissions
  for select to anon, authenticated
  using (true);

drop policy if exists crawl_snapshots_public_read on public.crawl_snapshots;
create policy crawl_snapshots_public_read on public.crawl_snapshots
  for select to anon, authenticated
  using (true);

drop policy if exists audio_briefs_public_read on public.audio_briefs;
create policy audio_briefs_public_read on public.audio_briefs
  for select to anon, authenticated
  using (true);

drop policy if exists disbursements_public_read on public.disbursements;
create policy disbursements_public_read on public.disbursements
  for select to anon, authenticated
  using (true);

-- Storage bucket for cached ElevenLabs MP3 audio briefs
insert into storage.buckets (id, name, public)
values ('audio-briefs', 'audio-briefs', true)
on conflict (id) do nothing;
