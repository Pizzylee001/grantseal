'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  CheckCircle,
  Copy,
  FilePlus,
  GitDiff,
  PaperPlaneTilt,
  SealCheck,
  SpinnerGap,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { AudioTapeDeck } from '@/components/grantseal/audio-tape-deck';
import { NotarySeal } from '@/components/grantseal/notary-seal';
import { useGrantSealWallet } from '@/components/providers/pollar-provider';
import type { AudioBrief, GrantRound, Submission } from '@/lib/types';
import { cn } from '@/lib/utils';

interface TriageDeskProps {
  initialRound: GrantRound;
  vaultBalanceSol: number | null;
  storageMode: 'supabase' | 'local_file';
}

function formatSol(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(amount);
}

function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function TriageDesk({
  initialRound,
  vaultBalanceSol,
  storageMode,
}: TriageDeskProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const wallet = useGrantSealWallet();

  const [round, setRound] = useState<GrantRound>(initialRound);
  const submissions = useMemo(() => round.submissions ?? [], [round.submissions]);

  const querySubId = searchParams.get('sub');
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (querySubId && submissions.some((s) => s.id === querySubId)) {
      return querySubId;
    }
    return submissions[0]?.id ?? '';
  });

  const activeSub = useMemo<Submission | null>(() => {
    return (
      submissions.find((s) => s.id === selectedId) ?? submissions[0] ?? null
    );
  }, [submissions, selectedId]);

  const [recrawling, setRecrawling] = useState(false);
  const [disbursing, setDisbursing] = useState(false);
  const [justSealedId, setJustSealedId] = useState<string | null>(null);
  const [fixDialogOpen, setFixDialogOpen] = useState(false);
  const [fixFeedback, setFixFeedback] = useState('');
  const [fixError, setFixError] = useState<string | null>(null);
  const [submittingFix, setSubmittingFix] = useState(false);
  const [disburseNotice, setDisburseNotice] = useState<string | null>(null);

  const latestSnapshot = activeSub?.snapshots?.[0] ?? null;
  const previousSnapshot = activeSub?.snapshots?.[1] ?? null;

  function selectSubmission(subId: string) {
    setSelectedId(subId);
    setDisburseNotice(null);
    const params = new URLSearchParams(searchParams.toString());
    params.set('sub', subId);
    router.replace(`/rounds/${round.slug}?${params.toString()}`, {
      scroll: false,
    });
  }

  function updateSubmissionInRound(updated: Submission, updatedRound?: GrantRound) {
    setRound((prev) => {
      const base = updatedRound ?? prev;
      const nextSubs = (base.submissions ?? []).map((s) =>
        s.id === updated.id ? updated : s
      );
      return { ...base, submissions: nextSubs };
    });
  }

  async function handleCopyApplyLink() {
    const url = `${window.location.origin}/apply/${round.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Builder portal link copied.');
    } catch {
      toast.info(url);
    }
  }

  async function handleRecrawl() {
    if (!activeSub) return;
    setRecrawling(true);
    setDisburseNotice(null);
    try {
      const res = await fetch(`/api/submissions/${activeSub.id}/reverify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        submission?: Submission;
        error?: string;
      };
      if (!res.ok || !data.submission) {
        throw new Error(data.error || 'Live re-crawl failed.');
      }
      updateSubmissionInRound(data.submission);
      toast.success(
        `Snapshot v${data.submission.current_version} recorded with updated diff.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Re-crawl failed.');
    } finally {
      setRecrawling(false);
    }
  }

  async function handleSubmitFix(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSub) return;
    if (fixFeedback.trim().length < 5) {
      setFixError('Write a concrete instruction (at least 5 characters).');
      return;
    }
    setSubmittingFix(true);
    setFixError(null);
    try {
      const res = await fetch(`/api/submissions/${activeSub.id}/request-fix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback: fixFeedback.trim() }),
      });
      const data = (await res.json()) as {
        submission?: Submission;
        error?: string;
      };
      if (!res.ok || !data.submission) {
        throw new Error(data.error || 'Could not record revision request.');
      }
      updateSubmissionInRound(data.submission);
      setFixDialogOpen(false);
      setFixFeedback('');
      toast.success('Revision requested. Builder can re-verify from the Apply portal.');
    } catch (err) {
      setFixError(
        err instanceof Error ? err.message : 'Failed to send revision request.'
      );
    } finally {
      setSubmittingFix(false);
    }
  }

  async function handleSealAndDisburse() {
    if (!activeSub || !latestSnapshot) return;
    setDisbursing(true);
    setDisburseNotice(null);
    try {
      const firstAttempt = await fetch(`/api/submissions/${activeSub.id}/disburse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disbursed_by: wallet.address || round.organizer_wallet,
        }),
      });
      const firstData = (await firstAttempt.json()) as {
        disbursement?: Submission['disbursement'];
        submission?: Submission;
        round?: GrantRound;
        error?: string;
        requiresWalletSignature?: boolean;
        attestationMemo?: string;
        recipientWallet?: string;
        amountSol?: number;
      };

      if (firstAttempt.ok && firstData.submission) {
        updateSubmissionInRound(firstData.submission, firstData.round);
        setJustSealedId(activeSub.id);
        toast.success(
          `Sealed & disbursed ${formatSol(round.tranche_amount_sol)} SOL on Solana Devnet.`
        );
        return;
      }

      // If no server treasury keypair is configured, sign directly with the connected Pollar or Phantom wallet.
      if (
        firstData.requiresWalletSignature &&
        firstData.attestationMemo &&
        firstData.recipientWallet &&
        firstData.amountSol
      ) {
        if (!wallet.connected) {
          setDisburseNotice(
            'No server Devnet treasury key is set. Connect your funded Pollar or Phantom Devnet wallet in the left rail to sign this payout from your browser, or set SOLANA_TREASURY_SECRET_KEY in .env.local.'
          );
          wallet.openConnect();
          return;
        }

        const txSignature = await wallet.sendSolanaAttestedTransfer({
          recipient: firstData.recipientWallet,
          amountSol: firstData.amountSol,
          memo: firstData.attestationMemo,
        });

        const secondAttempt = await fetch(
          `/api/submissions/${activeSub.id}/disburse`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              disbursed_by: wallet.address || round.organizer_wallet,
              solana_tx_signature: txSignature,
            }),
          }
        );
        const secondData = (await secondAttempt.json()) as {
          submission?: Submission;
          round?: GrantRound;
          error?: string;
        };
        if (!secondAttempt.ok || !secondData.submission) {
          throw new Error(
            secondData.error ||
              'Transaction sent on Devnet, but receipt recording failed.'
          );
        }
        updateSubmissionInRound(secondData.submission, secondData.round);
        setJustSealedId(activeSub.id);
        toast.success('Wallet-signed Devnet payout sealed with cryptographic receipt.');
        return;
      }

      throw new Error(firstData.error || 'Disbursement could not be completed.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Solana Devnet disbursement failed.';
      setDisburseNotice(message);
      toast.error(message);
    } finally {
      setDisbursing(false);
    }
  }

  function handleBriefSaved(brief: AudioBrief) {
    if (!activeSub) return;
    const prevBriefs = activeSub.audio_briefs ?? [];
    const nextBriefs = [
      brief,
      ...prevBriefs.filter(
        (b) =>
          !(
            b.snapshot_version === brief.snapshot_version &&
            b.language === brief.language
          )
      ),
    ];
    updateSubmissionInRound({ ...activeSub, audio_briefs: nextBriefs });
  }

  const remainingSol = Math.max(0, round.total_budget_sol - round.disbursed_sol);
  const sealState: 'sealed' | 'ready' | 'pending' =
    activeSub?.status === 'disbursed'
      ? 'sealed'
      : latestSnapshot?.all_required_passed
        ? 'ready'
        : 'pending';

  return (
    <div className="flex flex-col gap-6 animate-plate-register">
      {/* Round Header Plate */}
      <header className="chrome-plate p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="min-w-0 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {round.is_sample ? (
                <span className="px-2 py-0.5 rounded-[2px] bg-[var(--status-revision-bg)] text-[var(--status-revision)] border border-[#EBD2AA] text-[11px] font-semibold tabular-data">
                  SAMPLE PREVIEW ROUND
                </span>
              ) : null}
              <span className="px-2 py-0.5 rounded-[2px] bg-[var(--surface-recessed)] text-[var(--ink-secondary)] text-[11px] font-medium tabular-data">
                Storage: {storageMode === 'supabase' ? 'Supabase Postgres' : 'Local Preview Store'}
              </span>
            </div>
            <h1 className="text-[26px] sm:text-[32px] font-bold leading-tight text-[var(--ink-primary)]">
              {round.title}
            </h1>
            <p className="text-[14px] text-[var(--ink-secondary)] max-w-[68ch]">
              {round.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={`/apply/${round.slug}`}
              className="steel-btn min-h-11 px-3.5 text-[13px] font-medium inline-flex items-center gap-2"
            >
              <FilePlus size={16} aria-hidden={true} />
              <span>Builder Portal</span>
            </Link>
            <button
              type="button"
              onClick={handleCopyApplyLink}
              className="steel-btn min-h-11 px-3.5 text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Copy size={16} aria-hidden={true} />
              <span>Copy Apply Link</span>
            </button>
          </div>
        </div>

        {/* Vault & Budget Ledger Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[var(--border-hairline)]">
          <div className="recessed-well px-3 py-2">
            <div className="text-[11px] text-[var(--ink-secondary)]">Tranche Payout</div>
            <div className="text-[16px] font-semibold text-[var(--ink-primary)] tabular-data">
              {formatSol(round.tranche_amount_sol)} SOL
            </div>
          </div>
          <div className="recessed-well px-3 py-2">
            <div className="text-[11px] text-[var(--ink-secondary)]">Budget Remaining</div>
            <div className="text-[16px] font-semibold text-[var(--ink-primary)] tabular-data">
              {formatSol(remainingSol)} / {formatSol(round.total_budget_sol)} SOL
            </div>
          </div>
          <div className="recessed-well px-3 py-2">
            <div className="text-[11px] text-[var(--ink-secondary)]">Live Devnet Vault</div>
            <div className="text-[16px] font-semibold text-[var(--ink-primary)] tabular-data">
              {vaultBalanceSol !== null ? `${formatSol(vaultBalanceSol)} SOL` : 'RPC Unread'}
            </div>
          </div>
          <div className="recessed-well px-3 py-2">
            <div className="text-[11px] text-[var(--ink-secondary)]">Rubric Clauses</div>
            <div className="text-[16px] font-semibold text-[var(--ink-primary)] tabular-data">
              {round.clauses.length} checks · {submissions.length} submissions
            </div>
          </div>
        </div>
      </header>

      {/* Empty State when a newly created round has zero submissions */}
      {submissions.length === 0 ? (
        <section className="chrome-plate p-8 flex flex-col items-start gap-4">
          <h2 className="text-[22px] font-bold text-[var(--ink-primary)]">
            No builder submissions yet for this round
          </h2>
          <p className="text-[15px] text-[var(--ink-secondary)] max-w-[60ch]">
            Share the Builder Portal link with participants. As soon as a builder submits their live demo URL and public GitHub repository, Firecrawl audits every rubric clause automatically and queues the dossier here.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/apply/${round.slug}`}
              className="stamp-btn min-h-11 px-4 text-[14px] font-semibold inline-flex items-center gap-2"
            >
              <FilePlus size={17} aria-hidden={true} />
              <span>Submit First Project</span>
            </Link>
            <button
              type="button"
              onClick={handleCopyApplyLink}
              className="steel-btn min-h-11 px-4 text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Copy size={16} aria-hidden={true} />
              <span>Copy Builder Link</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Top Horizontal Submission Switcher */}
      {submissions.length > 0 ? (
        <div
          role="tablist"
          aria-label="Submissions in this round"
          className="flex flex-wrap gap-2"
        >
          {submissions.map((sub) => {
            const isSelected = sub.id === activeSub?.id;
            return (
              <button
                key={sub.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => selectSubmission(sub.id)}
                className={cn(
                  'min-h-11 px-3.5 py-2 rounded-[4px] text-left flex items-center gap-2.5 cursor-pointer transition-colors duration-150',
                  isSelected
                    ? 'bg-[var(--surface)] border border-[var(--ink-primary)] text-[var(--ink-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]'
                    : 'bg-[var(--surface-recessed)]/80 border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--surface)] hover:text-[var(--ink-primary)]'
                )}
              >
                <span
                  className={cn(
                    'size-2 rounded-full shrink-0',
                    sub.status === 'disbursed'
                      ? 'bg-[var(--accent-crimson)]'
                      : sub.status === 'audited_pass'
                        ? 'bg-[var(--status-pass)]'
                        : sub.status === 'revision_requested'
                          ? 'bg-[var(--status-revision)]'
                          : 'bg-[var(--status-fail)]'
                  )}
                  aria-hidden="true"
                />
                <span className="text-[13px] font-semibold">{sub.project_name}</span>
                <span className="text-[11px] tabular-data px-1.5 py-0.5 rounded-[2px] bg-[var(--ground)] text-[var(--ink-secondary)]">
                  v{sub.current_version}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* 7/5 Asymmetric Inspection Spread */}
      {activeSub && latestSnapshot ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Columns: Live Firecrawl Audit Dossier + Side-by-Side v1/v2 Diff */}
          <section className="lg:col-span-7 chrome-plate-active p-5 flex flex-col gap-5 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
              <div className="min-w-0 flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-semibold tabular-data px-2 py-0.5 rounded-[2px] bg-[var(--carbon-stage)] text-[var(--ink-inverse)]">
                    SNAPSHOT v{latestSnapshot.version}
                  </span>
                  <span className="text-[12px] tabular-data px-2 py-0.5 rounded-[2px] bg-[var(--surface-recessed)] text-[var(--ink-secondary)]">
                    {latestSnapshot.crawl_source === 'firecrawl'
                      ? 'Firecrawl Live Scrape'
                      : 'Direct HTTP Read'}
                  </span>
                  <span className="text-[12px] text-[var(--ink-secondary)] tabular-data">
                    {formatTimestamp(latestSnapshot.created_at)}
                  </span>
                </div>
                <h2 className="text-[22px] font-bold text-[var(--ink-primary)] mt-1">
                  {activeSub.project_name}
                </h2>
                <p className="text-[13px] text-[var(--ink-secondary)]">
                  Submitted by <strong className="font-medium text-[var(--ink-primary)]">{activeSub.builder_name}</strong> · Wallet{' '}
                  <span className="tabular-data break-all">{activeSub.builder_wallet}</span>
                </p>
              </div>

              {activeSub.status !== 'disbursed' ? (
                <button
                  type="button"
                  onClick={handleRecrawl}
                  disabled={recrawling}
                  className="steel-btn min-h-11 px-3 text-[13px] font-medium inline-flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {recrawling ? (
                    <SpinnerGap size={16} className="animate-spin" aria-hidden={true} />
                  ) : (
                    <ArrowCounterClockwise size={16} aria-hidden={true} />
                  )}
                  <span>{recrawling ? 'Crawling…' : 'Re-Crawl Live'}</span>
                </button>
              ) : null}
            </div>

            {/* Live Audited URLs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={activeSub.demo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="recessed-well p-3 flex items-center justify-between gap-2 hover:border-[var(--ink-primary)] transition-colors min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Live Demo · HTTP {latestSnapshot.demo_http_status ?? 'N/A'}
                  </div>
                  <div className="text-[13px] font-medium text-[var(--ink-primary)] tabular-data truncate">
                    {activeSub.demo_url}
                  </div>
                </div>
                <ArrowSquareOut size={16} className="shrink-0 text-[var(--ink-secondary)]" aria-hidden={true} />
              </a>

              <a
                href={activeSub.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="recessed-well p-3 flex items-center justify-between gap-2 hover:border-[var(--ink-primary)] transition-colors min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    GitHub Repository · HTTP {latestSnapshot.repo_http_status ?? 'N/A'}
                  </div>
                  <div className="text-[13px] font-medium text-[var(--ink-primary)] tabular-data truncate">
                    {activeSub.repo_url}
                  </div>
                </div>
                <ArrowSquareOut size={16} className="shrink-0 text-[var(--ink-secondary)]" aria-hidden={true} />
              </a>
            </div>

            {activeSub.reviewer_feedback ? (
              <div className="rounded-[2px] border border-[#EBD2AA] bg-[var(--status-revision-bg)] p-3 text-[13px] text-[var(--status-revision)]">
                <strong className="font-semibold">Latest Reviewer Note: </strong>
                {activeSub.reviewer_feedback}
              </div>
            ) : null}

            {/* Clause-by-Clause Rubric Evidence Table */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-[var(--ink-primary)]">
                  Verified Rubric Clauses
                </h3>
                <span className="text-[12px] tabular-data text-[var(--ink-secondary)]">
                  {latestSnapshot.clause_results.filter((c) => c.passed).length}/
                  {latestSnapshot.clause_results.length} passed
                </span>
              </div>

              <div className="border border-[var(--border-hairline)] rounded-[4px] divide-y divide-[var(--border-hairline)] bg-[var(--surface)]">
                {latestSnapshot.clause_results.map((clause) => {
                  const diffEntry = latestSnapshot.diff_from_previous.find(
                    (d) => d.clause_id === clause.clause_id
                  );
                  return (
                    <div key={clause.clause_id} className="p-3.5 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0">
                          {clause.passed ? (
                            <CheckCircle
                              size={18}
                              weight="fill"
                              className="text-[var(--status-pass)] shrink-0"
                              aria-hidden={true}
                            />
                          ) : (
                            <XCircle
                              size={18}
                              weight="fill"
                              className="text-[var(--status-fail)] shrink-0"
                              aria-hidden={true}
                            />
                          )}
                          <span className="text-[14px] font-semibold text-[var(--ink-primary)]">
                            {clause.title}
                          </span>
                          <span className="text-[11px] tabular-data text-[var(--ink-secondary)]">
                            ({clause.required ? 'Required' : 'Optional'} · {clause.target})
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {diffEntry?.change === 'fixed' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[var(--status-pass-bg)] text-[var(--status-pass)] border border-[#B5DFD0] text-[11px] font-semibold">
                              <GitDiff size={13} aria-hidden={true} />
                              <span>Fixed in v{latestSnapshot.version}</span>
                            </span>
                          ) : null}
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-[2px] text-[11px] font-semibold uppercase tabular-data',
                              clause.passed
                                ? 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
                                : 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
                            )}
                          >
                            {clause.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </div>
                      </div>

                      <p className="text-[13px] text-[var(--ink-secondary)]">
                        {clause.reason}
                      </p>

                      {/* Side-by-side v1 vs v2 diff well when a prior snapshot exists */}
                      {previousSnapshot && diffEntry && diffEntry.previous_quote ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                          <div className="recessed-well p-2.5 text-[12px] min-w-0">
                            <div className="text-[11px] font-semibold text-[var(--ink-secondary)] tabular-data mb-1">
                              v{previousSnapshot.version} · {diffEntry.previous_passed ? 'PASS' : 'FAIL'}
                            </div>
                            <p className="text-[var(--ink-secondary)] break-words">
                              {diffEntry.previous_quote}
                            </p>
                          </div>
                          <div
                            className={cn(
                              'rounded-[2px] border p-2.5 text-[12px] min-w-0',
                              clause.passed
                                ? 'bg-[var(--status-pass-bg)]/60 border-[#B5DFD0]'
                                : 'bg-[var(--status-fail-bg)]/60 border-[#E5BAC3]'
                            )}
                          >
                            <div className="text-[11px] font-semibold text-[var(--ink-primary)] tabular-data mb-1">
                              v{latestSnapshot.version} · {clause.passed ? 'PASS' : 'FAIL'}
                            </div>
                            <p className="text-[var(--ink-primary)] break-words">
                              {clause.quote}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="recessed-well p-2.5 text-[12px] text-[var(--ink-primary)] break-words">
                          {clause.quote}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Canonical SHA-256 Digest Strip */}
            <div className="recessed-well p-3 flex flex-col gap-1 min-w-0">
              <div className="text-[11px] font-semibold text-[var(--ink-secondary)] uppercase tracking-wide">
                Deterministic Evidence SHA-256 Digest (v{latestSnapshot.version})
              </div>
              <code className="text-[12px] text-[var(--ink-primary)] tabular-data break-all">
                {latestSnapshot.evidence_sha256}
              </code>
            </div>
          </section>

          {/* Right 5 Columns: Carbon ElevenLabs Tape Deck + Notary Stamp Pad */}
          <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
            <AudioTapeDeck
              key={`${activeSub.id}-v${latestSnapshot.version}`}
              submissionId={activeSub.id}
              snapshotVersion={latestSnapshot.version}
              initialBriefs={activeSub.audio_briefs ?? []}
              onBriefSaved={handleBriefSaved}
            />

            {/* Notary Stamp & Solana Disbursement Plate */}
            <section
              aria-label="Solana Devnet Tranche Settlement"
              className="chrome-plate-active p-5 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex flex-col gap-1">
                  <h3 className="text-[18px] font-bold text-[var(--ink-primary)]">
                    Notary Stamp &amp; Payout
                  </h3>
                  <p className="text-[13px] text-[var(--ink-secondary)]">
                    {activeSub.status === 'disbursed'
                      ? 'Tranche settled on Solana Devnet with canonical SHA-256 memo.'
                      : latestSnapshot.all_required_passed
                        ? 'All required rubric clauses passed. Ready to attest and release tranche.'
                        : 'One or more required clauses failed. Send feedback so the builder can re-verify.'}
                  </p>
                </div>
                <NotarySeal
                  status={sealState}
                  animateStamp={justSealedId === activeSub.id}
                  size={84}
                />
              </div>

              <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-hairline)] text-[13px]">
                <div>
                  <dt className="text-[11px] text-[var(--ink-secondary)]">Release Amount</dt>
                  <dd className="font-semibold text-[var(--ink-primary)] tabular-data">
                    {formatSol(round.tranche_amount_sol)} SOL
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--ink-secondary)]">Recipient Provider</dt>
                  <dd className="font-semibold text-[var(--ink-primary)] uppercase tabular-data">
                    {activeSub.wallet_provider}
                  </dd>
                </div>
                <div className="col-span-2 min-w-0">
                  <dt className="text-[11px] text-[var(--ink-secondary)]">Recipient Solana Wallet</dt>
                  <dd className="text-[12px] text-[var(--ink-primary)] tabular-data break-all">
                    {activeSub.builder_wallet}
                  </dd>
                </div>
              </dl>

              {disburseNotice ? (
                <div
                  role="alert"
                  className="rounded-[2px] border border-[#E5BAC3] bg-[var(--status-fail-bg)] p-3 text-[12px] text-[var(--status-fail)] leading-relaxed"
                >
                  {disburseNotice}
                </div>
              ) : null}

              {activeSub.disbursement ? (
                <div className="flex flex-col gap-2.5 pt-2">
                  <div className="recessed-well p-3 flex flex-col gap-1">
                    <div className="text-[11px] text-[var(--ink-secondary)]">Receipt Code</div>
                    <div className="text-[14px] font-semibold text-[var(--ink-primary)] tabular-data">
                      {activeSub.disbursement.receipt_code}
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)] mt-1">
                      Solana Devnet Signature
                    </div>
                    <code className="text-[11px] text-[var(--ink-primary)] tabular-data break-all">
                      {activeSub.disbursement.solana_tx_signature}
                    </code>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/receipts/${activeSub.disbursement.receipt_code}`}
                      className="stamp-btn min-h-11 px-4 text-[14px] font-semibold inline-flex items-center justify-center gap-2 flex-1"
                    >
                      <SealCheck size={17} weight="bold" aria-hidden={true} />
                      <span>Open Cryptographic Receipt</span>
                    </Link>
                    <a
                      href={`https://explorer.solana.com/tx/${activeSub.disbursement.solana_tx_signature}?cluster=${activeSub.disbursement.solana_cluster}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="steel-btn min-h-11 px-3.5 text-[13px] font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <span>Solana Explorer</span>
                      <ArrowSquareOut size={15} aria-hidden={true} />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleSealAndDisburse}
                    disabled={disbursing || !latestSnapshot.all_required_passed}
                    className="stamp-btn min-h-12 px-4 text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {disbursing ? (
                      <SpinnerGap size={18} className="animate-spin" aria-hidden={true} />
                    ) : (
                      <SealCheck size={18} weight="bold" aria-hidden={true} />
                    )}
                    <span>
                      {disbursing
                        ? 'Sealing on Solana Devnet…'
                        : `Seal & Disburse ${formatSol(round.tranche_amount_sol)} SOL`}
                    </span>
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFixDialogOpen(true)}
                      className="steel-btn min-h-11 px-3 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <WarningCircle size={16} aria-hidden={true} />
                      <span>Request Fix</span>
                    </button>
                    <Link
                      href={`/apply/${round.slug}?submission=${activeSub.id}`}
                      className="steel-btn min-h-11 px-3 text-[13px] font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <PaperPlaneTilt size={16} aria-hidden={true} />
                      <span>Builder Revision View</span>
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}

      {/* Request Fix Modal */}
      <Dialog open={fixDialogOpen} onOpenChange={setFixDialogOpen}>
        <DialogContent className="bg-[var(--surface)] border border-[var(--ink-primary)] rounded-[4px] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[20px] font-bold text-[var(--ink-primary)]">
              Request Revision from Builder
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[var(--ink-secondary)]">
              Tell {activeSub?.builder_name} exactly what to update before running Re-Verify v
              {(activeSub?.current_version ?? 1) + 1}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitFix} className="flex flex-col gap-4 mt-2">
            <Field data-invalid={Boolean(fixError)}>
              <FieldLabel htmlFor="fix-feedback">Specific Fix Instructions</FieldLabel>
              <Textarea
                id="fix-feedback"
                name="feedback"
                rows={4}
                value={fixFeedback}
                onChange={(e) => setFixFeedback(e.target.value)}
                placeholder="Add an MIT LICENSE file to the root of your GitHub repository and include your Solana Devnet explorer link…"
                aria-invalid={Boolean(fixError)}
                className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px]"
              />
              {fixError ? <FieldError>{fixError}</FieldError> : null}
            </Field>
            <DialogFooter className="gap-2">
              <button
                type="button"
                onClick={() => setFixDialogOpen(false)}
                className="steel-btn min-h-11 px-4 text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingFix}
                className="stamp-btn min-h-11 px-4 text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submittingFix ? (
                  <SpinnerGap size={16} className="animate-spin" aria-hidden={true} />
                ) : null}
                <span>{submittingFix ? 'Sending…' : 'Send Fix Request'}</span>
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
