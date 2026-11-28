import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import {
  CheckCircle,
  FilePlus,
  FolderPlus,
  GitDiff,
  Globe,
  SealCheck,
  Waveform,
  XCircle,
} from '@phosphor-icons/react/dist/ssr';
import {
  getStorageMode,
  listLedgerDisbursements,
  listRounds,
} from '@/lib/db/store';
import { NotarySeal } from '@/components/grantseal/notary-seal';
import { SubmissionStatusPill } from '@/components/grantseal/status-pill';
import { Skeleton } from '@/components/ui/skeleton';

function formatSol(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(amount);
}

export default function OverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-32 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
          <Skeleton className="h-44 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
          <Skeleton className="h-72 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  await connection();
  const [rounds, ledger] = await Promise.all([
    listRounds(),
    listLedgerDisbursements(),
  ]);

  const storageMode = getStorageMode();
  const primaryRound = rounds[0] ?? null;
  const specimenSub = primaryRound?.submissions?.[0] ?? null;
  const specimenSnap = specimenSub?.snapshots?.[0] ?? null;

  const integrations = [
    {
      name: 'Supabase Postgres',
      live: storageMode === 'supabase',
      fallback: 'Local JSON store active',
    },
    {
      name: 'Firecrawl v2',
      live: Boolean(process.env.FIRECRAWL_API_KEY?.trim()),
      fallback: 'Direct HTTP read fallback',
    },
    {
      name: 'ElevenLabs TTS',
      live: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
      fallback: 'Verified EN/ES transcript mode',
    },
    {
      name: 'Pollar Wallets',
      live: Boolean(process.env.NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY?.trim()),
      fallback: 'Phantom / direct Devnet mode',
    },
  ];

  return (
    <div className="flex flex-col gap-8 animate-plate-register">
      {/* Persuade Entry Header (no eyebrow kicker, crisp editorial scale) */}
      <section className="flex flex-col gap-5 pt-2">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="flex flex-col gap-3 max-w-[700px]">
            <h1 className="text-[36px] sm:text-[48px] font-extrabold leading-[1.04] tracking-[-0.035em] text-[var(--ink-primary)]">
              Audit the live demo. Seal the Solana payout.
            </h1>
            <p className="text-[16px] sm:text-[17px] text-[var(--ink-secondary)] max-w-[60ch]">
              GrantSeal crawls submitted demos and GitHub repos with Firecrawl, synthesizes multilingual ElevenLabs reviewer briefs, tracks v1 to v2 revision diffs in Supabase, and attests Solana Devnet tranches with a verifiable SHA-256 memo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={primaryRound ? `/rounds/${primaryRound.slug}` : '/rounds/new'}
              className="stamp-btn min-h-12 px-5 text-[14px] font-semibold inline-flex items-center gap-2"
            >
              <SealCheck size={18} weight="bold" aria-hidden={true} />
              <span>Open Reviewer Triage Desk</span>
            </Link>
            <Link
              href="/rounds/new"
              className="steel-btn min-h-12 px-4 text-[14px] font-medium inline-flex items-center gap-2"
            >
              <FolderPlus size={17} aria-hidden={true} />
              <span>Launch New Round</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Full-Width Carbon Sequential 4-Stage Pipeline Ribbon */}
      <section
        aria-label="Four-stage verification pipeline"
        className="rounded-[4px] bg-[var(--carbon-stage)] text-[var(--ink-inverse)] border border-[#2A3142] p-5"
      >
        <ol className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <li className="rounded-[2px] bg-[#0F131B] border border-[#252D3F] p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tabular-data text-[#F5A8B7] font-semibold">
                STAGE 01
              </span>
              <Globe size={17} className="text-[#C5CCD8]" aria-hidden={true} />
            </div>
            <h2 className="text-[15px] font-bold text-[var(--ink-inverse)]">
              Firecrawl Live Audit
            </h2>
            <p className="text-[13px] text-[#B8C0D0] leading-snug">
              Scrapes each deployed URL and GitHub README to grade every rubric clause with quoted evidence.
            </p>
          </li>

          <li className="rounded-[2px] bg-[#0F131B] border border-[#252D3F] p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tabular-data text-[#F5A8B7] font-semibold">
                STAGE 02
              </span>
              <Waveform size={17} className="text-[#C5CCD8]" aria-hidden={true} />
            </div>
            <h2 className="text-[15px] font-bold text-[var(--ink-inverse)]">
              ElevenLabs EN / ES Brief
            </h2>
            <p className="text-[13px] text-[#B8C0D0] leading-snug">
              Generates a 20-second spoken triage summary grounded strictly in verified pass and fail results.
            </p>
          </li>

          <li className="rounded-[2px] bg-[#0F131B] border border-[#252D3F] p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tabular-data text-[#F5A8B7] font-semibold">
                STAGE 03
              </span>
              <GitDiff size={17} className="text-[#C5CCD8]" aria-hidden={true} />
            </div>
            <h2 className="text-[15px] font-bold text-[var(--ink-inverse)]">
              Revision Diff in Supabase
            </h2>
            <p className="text-[13px] text-[#B8C0D0] leading-snug">
              Builders fix missing requirements and trigger v2 re-crawls that diff fixed clauses side by side.
            </p>
          </li>

          <li className="rounded-[2px] bg-[#0F131B] border border-[#252D3F] p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tabular-data text-[#F5A8B7] font-semibold">
                STAGE 04
              </span>
              <SealCheck size={17} className="text-[#F5A8B7]" aria-hidden={true} />
            </div>
            <h2 className="text-[15px] font-bold text-[var(--ink-inverse)]">
              Solana Attested Payout
            </h2>
            <p className="text-[13px] text-[#B8C0D0] leading-snug">
              Releases Devnet SOL via Pollar or Solana wallet with the canonical SHA-256 hash sealed on-chain.
            </p>
          </li>
        </ol>
      </section>

      {/* Asymmetric 7/5 Split: Active Rounds Index + Live Audited Specimen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 flex flex-col gap-4 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[22px] font-bold text-[var(--ink-primary)]">
              Active Grant Rounds ({rounds.length})
            </h2>
            <Link
              href="/ledger"
              className="text-[13px] font-medium text-[var(--accent-crimson)] hover:underline"
            >
              Public Ledger ({ledger.length} sealed)
            </Link>
          </div>

          <div className="flex flex-col gap-3">
            {rounds.length === 0 ? (
              <div className="chrome-plate p-6 flex flex-col items-start gap-3">
                <h3 className="text-[18px] font-bold text-[var(--ink-primary)]">
                  No grant rounds published yet
                </h3>
                <p className="text-[14px] text-[var(--ink-secondary)] max-w-[54ch]">
                  Your Supabase Postgres database is live and ready. Launch your first Solana Devnet grant round with verifiable rubric clauses to open the Triage Desk and Builder Portal.
                </p>
                <Link
                  href="/rounds/new"
                  className="stamp-btn min-h-11 px-4 text-[14px] font-semibold inline-flex items-center gap-2"
                >
                  <FolderPlus size={17} aria-hidden={true} />
                  <span>Launch First Grant Round</span>
                </Link>
              </div>
            ) : null}
            {rounds.map((round) => {
              const subs = round.submissions ?? [];
              const remaining = Math.max(
                0,
                round.total_budget_sol - round.disbursed_sol
              );
              return (
                <article
                  key={round.id}
                  className="chrome-plate p-5 flex flex-col gap-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {round.is_sample ? (
                          <span className="px-2 py-0.5 rounded-[2px] bg-[var(--status-revision-bg)] text-[var(--status-revision)] border border-[#EBD2AA] text-[11px] font-semibold tabular-data">
                            SAMPLE PREVIEW
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-[2px] bg-[var(--status-pass-bg)] text-[var(--status-pass)] border border-[#B5DFD0] text-[11px] font-semibold tabular-data">
                            LIVE ROUND
                          </span>
                        )}
                        <span className="text-[12px] text-[var(--ink-secondary)] tabular-data">
                          {round.clauses.length} clauses · {subs.length}{' '}
                          {subs.length === 1 ? 'submission' : 'submissions'}
                        </span>
                      </div>
                      <h3 className="text-[19px] font-bold text-[var(--ink-primary)]">
                        {round.title}
                      </h3>
                      <p className="text-[13px] text-[var(--ink-secondary)]">
                        {round.description}
                      </p>
                    </div>

                    <div className="recessed-well px-3 py-2 shrink-0">
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        Tranche / Remaining
                      </div>
                      <div className="text-[14px] font-semibold text-[var(--ink-primary)] tabular-data">
                        {formatSol(round.tranche_amount_sol)} /{' '}
                        {formatSol(remaining)} SOL
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
                    <Link
                      href={`/rounds/${round.slug}`}
                      className="steel-btn min-h-10 px-3.5 text-[13px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <SealCheck size={15} aria-hidden={true} />
                      <span>Open Triage Desk</span>
                    </Link>
                    <Link
                      href={`/apply/${round.slug}`}
                      className="steel-btn min-h-10 px-3.5 text-[13px] font-medium inline-flex items-center gap-1.5"
                    >
                      <FilePlus size={15} aria-hidden={true} />
                      <span>Submit Project</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Right 5 Columns: Live Audited Specimen Plate + Integration Readiness */}
        <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
          {specimenSub && specimenSnap && primaryRound ? (
            <section
              aria-label="Live audited dossier specimen"
              className="chrome-plate-active p-5 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex flex-col gap-1.5">
                  <SubmissionStatusPill status={specimenSub.status} />
                  <h2 className="text-[19px] font-bold text-[var(--ink-primary)]">
                    {specimenSub.project_name}
                  </h2>
                  <p className="text-[12px] text-[var(--ink-secondary)] tabular-data">
                    Snapshot v{specimenSnap.version} · {primaryRound.tranche_amount_sol} SOL tranche
                  </p>
                </div>
                <NotarySeal
                  status={
                    specimenSub.status === 'disbursed'
                      ? 'sealed'
                      : specimenSnap.all_required_passed
                        ? 'ready'
                        : 'pending'
                  }
                  size={78}
                />
              </div>

              <ul className="border border-[var(--border-hairline)] rounded-[4px] divide-y divide-[var(--border-hairline)]">
                {specimenSnap.clause_results.slice(0, 4).map((c) => (
                  <li
                    key={c.clause_id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[13px]"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      {c.passed ? (
                        <CheckCircle
                          size={15}
                          weight="fill"
                          className="text-[var(--status-pass)] shrink-0"
                          aria-hidden={true}
                        />
                      ) : (
                        <XCircle
                          size={15}
                          weight="fill"
                          className="text-[var(--status-fail)] shrink-0"
                          aria-hidden={true}
                        />
                      )}
                      <span className="truncate text-[var(--ink-primary)] font-medium">
                        {c.title}
                      </span>
                    </span>
                    <span className="tabular-data text-[11px] font-semibold text-[var(--ink-secondary)]">
                      {c.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="recessed-well p-2.5 min-w-0">
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  Canonical Evidence SHA-256
                </div>
                <code className="text-[11px] text-[var(--ink-primary)] tabular-data break-all">
                  {specimenSnap.evidence_sha256}
                </code>
              </div>

              <Link
                href={`/rounds/${primaryRound.slug}?sub=${specimenSub.id}`}
                className="steel-btn min-h-11 px-4 text-[13px] font-semibold inline-flex items-center justify-center"
              >
                Inspect Dossier &amp; Diff in Triage Desk
              </Link>
            </section>
          ) : null}

          <section className="chrome-plate p-5 flex flex-col gap-3">
            <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
              Environment Readiness
            </h2>
            <ul className="flex flex-col gap-2 text-[13px]">
              {integrations.map((item) => (
                <li
                  key={item.name}
                  className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] last:border-b-0 pb-2 last:pb-0"
                >
                  <span className="font-medium text-[var(--ink-primary)]">
                    {item.name}
                  </span>
                  <span
                    className={
                      item.live
                        ? 'text-[12px] font-semibold text-[var(--status-pass)] tabular-data'
                        : 'text-[12px] text-[var(--ink-secondary)] tabular-data'
                    }
                  >
                    {item.live ? 'Live Key Active' : item.fallback}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
