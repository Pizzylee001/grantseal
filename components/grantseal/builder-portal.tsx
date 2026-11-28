'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowCounterClockwise,
  CheckCircle,
  GitDiff,
  SealCheck,
  SpinnerGap,
  Wallet,
  XCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useGrantSealWallet } from '@/components/providers/pollar-provider';
import type { GrantRound, Submission } from '@/lib/types';

interface BuilderPortalProps {
  round: GrantRound;
  initialSubmissionId?: string | null;
}

export function BuilderPortal({
  round,
  initialSubmissionId,
}: BuilderPortalProps) {
  const wallet = useGrantSealWallet();

  const existingSubmission = useMemo(() => {
    if (!initialSubmissionId) return null;
    return round.submissions?.find((s) => s.id === initialSubmissionId) ?? null;
  }, [initialSubmissionId, round.submissions]);

  const [activeSubmission, setActiveSubmission] = useState<Submission | null>(
    existingSubmission
  );

  // New submission form fields
  const [projectName, setProjectName] = useState('');
  const [builderName, setBuilderName] = useState('');
  const [builderEmail, setBuilderEmail] = useState('');
  const [builderWallet, setBuilderWallet] = useState(wallet.address || '');
  const [demoUrl, setDemoUrl] = useState(existingSubmission?.demo_url || '');
  const [repoUrl, setRepoUrl] = useState(existingSubmission?.repo_url || '');
  const [milestoneNotes, setMilestoneNotes] = useState(
    existingSubmission?.milestone_notes || ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveWallet = builderWallet.trim() || wallet.address || '';

  function handleBindConnectedWallet() {
    if (!wallet.address) {
      wallet.openConnect();
      return;
    }
    setBuilderWallet(wallet.address);
    toast.success('Recipient Solana wallet filled from connected session.');
  }

  async function handleInitialSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (projectName.trim().length < 2) {
      setFormError('Enter your project name.');
      return;
    }
    if (builderName.trim().length < 2) {
      setFormError('Enter your name or team name.');
      return;
    }
    if (!effectiveWallet) {
      setFormError('Connect a Pollar/Solana wallet or enter your Solana Devnet address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/rounds/${round.id}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_name: projectName.trim(),
          builder_name: builderName.trim(),
          builder_email: builderEmail.trim(),
          builder_wallet: effectiveWallet,
          wallet_provider: wallet.providerLabel || 'manual',
          demo_url: demoUrl.trim(),
          repo_url: repoUrl.trim(),
          milestone_notes: milestoneNotes.trim(),
        }),
      });
      const data = (await res.json()) as {
        submission?: Submission;
        error?: string;
      };
      if (!res.ok || !data.submission) {
        throw new Error(data.error || 'Submission audit failed.');
      }

      setActiveSubmission(data.submission);
      setDemoUrl(data.submission.demo_url);
      setRepoUrl(data.submission.repo_url);
      setMilestoneNotes(data.submission.milestone_notes);
      toast.success(
        data.submission.status === 'audited_pass'
          ? 'Live audit complete: all required clauses passed.'
          : 'Live audit complete: review failed clauses below and re-verify.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit project.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReverify(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSubmission) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/submissions/${activeSubmission.id}/reverify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          demo_url: demoUrl.trim(),
          repo_url: repoUrl.trim(),
          milestone_notes: milestoneNotes.trim(),
        }),
      });
      const data = (await res.json()) as {
        submission?: Submission;
        error?: string;
      };
      if (!res.ok || !data.submission) {
        throw new Error(data.error || 'Re-verification crawl failed.');
      }
      setActiveSubmission(data.submission);
      toast.success(
        `Snapshot v${data.submission.current_version} verified with diff recorded.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Re-verification failed.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const latestSnapshot = activeSubmission?.snapshots?.[0] ?? null;

  return (
    <div className="flex flex-col gap-6 animate-plate-register">
      <header className="chrome-plate p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-[2px] bg-[var(--carbon-stage)] text-[var(--ink-inverse)] text-[11px] font-semibold tabular-data">
              BUILDER PORTAL
            </span>
            <span className="px-2 py-0.5 rounded-[2px] bg-[var(--surface-recessed)] text-[var(--ink-secondary)] text-[11px] font-medium tabular-data">
              Tranche: {round.tranche_amount_sol} SOL on Solana Devnet
            </span>
          </div>
          <h1 className="text-[26px] sm:text-[32px] font-bold text-[var(--ink-primary)]">
            {round.title}
          </h1>
          <p className="text-[14px] text-[var(--ink-secondary)] max-w-[66ch]">
            {round.description}
          </p>
        </div>

        <Link
          href={`/rounds/${round.slug}${activeSubmission ? `?sub=${activeSubmission.id}` : ''}`}
          className="steel-btn min-h-11 px-4 text-[13px] font-medium inline-flex items-center justify-center shrink-0"
        >
          Open Reviewer Triage Desk
        </Link>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Submission or Revision Form */}
        <section className="lg:col-span-7 chrome-plate-active p-5 sm:p-6 flex flex-col gap-5">
          {activeSubmission && latestSnapshot ? (
            <div className="flex flex-col gap-5">
              <div className="flex items-start justify-between gap-3 flex-wrap border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <h2 className="text-[22px] font-bold text-[var(--ink-primary)]">
                    {activeSubmission.project_name} · Revision v
                    {activeSubmission.current_version}
                  </h2>
                  <p className="text-[13px] text-[var(--ink-secondary)]">
                    Fix any failing clauses below, then trigger a live Re-Verify crawl to produce a diff for the reviewer.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubmission(null);
                    setFormError(null);
                  }}
                  className="steel-btn min-h-10 px-3 text-[12px] font-medium cursor-pointer"
                >
                  Submit Another Project
                </button>
              </div>

              {activeSubmission.reviewer_feedback ? (
                <div className="rounded-[2px] border border-[#EBD2AA] bg-[var(--status-revision-bg)] p-3.5 text-[13px] text-[var(--status-revision)]">
                  <strong className="font-semibold">Reviewer Requested Fix: </strong>
                  {activeSubmission.reviewer_feedback}
                </div>
              ) : null}

              {/* Clause Status Checklist */}
              <div className="border border-[var(--border-hairline)] rounded-[4px] divide-y divide-[var(--border-hairline)]">
                {latestSnapshot.clause_results.map((c) => {
                  const diff = latestSnapshot.diff_from_previous.find(
                    (d) => d.clause_id === c.clause_id
                  );
                  return (
                    <div key={c.clause_id} className="p-3.5 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          {c.passed ? (
                            <CheckCircle
                              size={17}
                              weight="fill"
                              className="text-[var(--status-pass)] shrink-0"
                              aria-hidden={true}
                            />
                          ) : (
                            <XCircle
                              size={17}
                              weight="fill"
                              className="text-[var(--status-fail)] shrink-0"
                              aria-hidden={true}
                            />
                          )}
                          <span className="text-[14px] font-semibold text-[var(--ink-primary)]">
                            {c.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {diff?.change === 'fixed' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[var(--status-pass-bg)] text-[var(--status-pass)] text-[11px] font-semibold">
                              <GitDiff size={13} aria-hidden={true} />
                              <span>Fixed</span>
                            </span>
                          ) : null}
                          <span className="text-[11px] font-semibold tabular-data">
                            {c.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </div>
                      </div>
                      <p className="text-[12px] text-[var(--ink-secondary)]">
                        {c.reason}
                      </p>
                      <div className="recessed-well px-2.5 py-2 text-[12px] text-[var(--ink-primary)] break-words">
                        {c.quote}
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeSubmission.status !== 'disbursed' ? (
                <form onSubmit={handleReverify} className="flex flex-col gap-4 pt-2">
                  <FieldGroup className="flex flex-col gap-4">
                    <Field>
                      <FieldLabel htmlFor="rev-demo-url">Updated Live Demo URL</FieldLabel>
                      <Input
                        id="rev-demo-url"
                        type="url"
                        value={demoUrl}
                        onChange={(e) => setDemoUrl(e.target.value)}
                        className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data text-[13px]"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="rev-repo-url">Updated GitHub Repo URL</FieldLabel>
                      <Input
                        id="rev-repo-url"
                        type="url"
                        value={repoUrl}
                        onChange={(e) => setRepoUrl(e.target.value)}
                        className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data text-[13px]"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="rev-notes">What You Fixed</FieldLabel>
                      <Textarea
                        id="rev-notes"
                        rows={2}
                        value={milestoneNotes}
                        onChange={(e) => setMilestoneNotes(e.target.value)}
                        placeholder="Added MIT LICENSE file and linked Solana Devnet transaction…"
                        className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px]"
                      />
                    </Field>
                  </FieldGroup>

                  {formError ? <FieldError role="alert">{formError}</FieldError> : null}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="stamp-btn min-h-12 px-5 text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? (
                        <SpinnerGap size={18} className="animate-spin" aria-hidden={true} />
                      ) : (
                        <ArrowCounterClockwise size={18} aria-hidden={true} />
                      )}
                      <span>
                        {submitting
                          ? 'Crawling & Diffing…'
                          : `Re-Verify & Diff v${activeSubmission.current_version + 1}`}
                      </span>
                    </button>
                    <Link
                      href={`/rounds/${round.slug}?sub=${activeSubmission.id}`}
                      className="steel-btn min-h-12 px-4 text-[13px] font-medium inline-flex items-center"
                    >
                      Inspect in Reviewer Desk
                    </Link>
                  </div>
                </form>
              ) : (
                <div className="recessed-well p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-[var(--accent-crimson)] font-semibold text-[14px]">
                    <SealCheck size={18} weight="bold" aria-hidden={true} />
                    <span>This submission has been sealed and disbursed on Solana Devnet.</span>
                  </div>
                  {activeSubmission.disbursement ? (
                    <Link
                      href={`/receipts/${activeSubmission.disbursement.receipt_code}`}
                      className="stamp-btn min-h-10 px-4 text-[13px] font-semibold inline-flex items-center"
                    >
                      View Receipt
                    </Link>
                  ) : null}
                </div>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleInitialSubmit}
              className="flex flex-col gap-5"
              noValidate
            >
              <div>
                <h2 className="text-[22px] font-bold text-[var(--ink-primary)]">
                  Submit Milestone for Live Firecrawl Audit
                </h2>
                <p className="text-[13px] text-[var(--ink-secondary)] mt-1">
                  Sign in with Pollar to spin up a Solana payout wallet with email/Google, connect Phantom, or paste your Solana Devnet wallet address.
                </p>
              </div>

              {/* Pollar / Solana Wallet Strip */}
              <div className="recessed-well p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
                    {wallet.connected && wallet.address
                      ? `Connected via ${wallet.providerLabel?.toUpperCase()}`
                      : 'Payout Wallet Onboarding (Pollar / Solana)'}
                  </div>
                  <div className="text-[12px] text-[var(--ink-secondary)] tabular-data truncate">
                    {wallet.address ||
                      (wallet.pollarConfigured
                        ? 'Create an embedded Solana wallet with email or Google.'
                        : 'Connect Phantom/Solflare or enter your Devnet address below.')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleBindConnectedWallet}
                  className="steel-btn min-h-10 px-3 text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Wallet size={15} aria-hidden={true} />
                  <span>
                    {wallet.address
                      ? 'Use Connected Address'
                      : wallet.pollarConfigured
                        ? 'Sign in with Pollar'
                        : 'Connect Wallet'}
                  </span>
                </button>
              </div>

              <FieldGroup className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel htmlFor="project-name">Project Name</FieldLabel>
                    <Input
                      id="project-name"
                      name="project_name"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Solana Receipt Verifier…"
                      className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11"
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="builder-name">Builder / Team Name</FieldLabel>
                    <Input
                      id="builder-name"
                      name="builder_name"
                      autoComplete="name"
                      value={builderName}
                      onChange={(e) => setBuilderName(e.target.value)}
                      placeholder="Lee / Campus Builders…"
                      className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11"
                      required
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel htmlFor="builder-wallet">
                      Recipient Solana Devnet Wallet
                    </FieldLabel>
                    <Input
                      id="builder-wallet"
                      name="builder_wallet"
                      spellCheck={false}
                      autoComplete="off"
                      value={effectiveWallet}
                      onChange={(e) => setBuilderWallet(e.target.value)}
                      placeholder="7EcDhSYG… (Solana base58 address)…"
                      className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data text-[13px]"
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="builder-email">
                      Email (optional)
                    </FieldLabel>
                    <Input
                      id="builder-email"
                      name="builder_email"
                      type="email"
                      autoComplete="email"
                      spellCheck={false}
                      value={builderEmail}
                      onChange={(e) => setBuilderEmail(e.target.value)}
                      placeholder="builder@university.edu…"
                      className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11"
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="demo-url">Public Live Demo URL</FieldLabel>
                  <Input
                    id="demo-url"
                    name="demo_url"
                    type="url"
                    spellCheck={false}
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                    placeholder="https://your-app.vercel.app…"
                    className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data text-[13px]"
                    required
                  />
                  <FieldDescription>
                    Must be a publicly reachable http(s) URL (no localhost or private IPs).
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="repo-url">Public GitHub Repository URL</FieldLabel>
                  <Input
                    id="repo-url"
                    name="repo_url"
                    type="url"
                    spellCheck={false}
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo…"
                    className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data text-[13px]"
                    required
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="milestone-notes">
                    Milestone Notes (optional)
                  </FieldLabel>
                  <Textarea
                    id="milestone-notes"
                    name="milestone_notes"
                    rows={3}
                    value={milestoneNotes}
                    onChange={(e) => setMilestoneNotes(e.target.value)}
                    placeholder="Summarize what reviewers should check on your live Solana Devnet demo…"
                    className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px]"
                  />
                </Field>
              </FieldGroup>

              {formError ? <FieldError role="alert">{formError}</FieldError> : null}

              <button
                type="submit"
                disabled={submitting}
                className="stamp-btn min-h-12 px-5 text-[14px] font-semibold inline-flex items-center justify-center gap-2 self-start cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <SpinnerGap size={18} className="animate-spin" aria-hidden={true} />
                ) : null}
                <span>
                  {submitting
                    ? 'Crawling Live URLs with Firecrawl…'
                    : 'Submit & Run Live Audit'}
                </span>
              </button>
            </form>
          )}
        </section>

        {/* Right 5 Columns: Round Rubric Reference */}
        <aside className="lg:col-span-5 chrome-plate p-5 flex flex-col gap-4">
          <h2 className="text-[18px] font-bold text-[var(--ink-primary)]">
            What Firecrawl Will Verify ({round.clauses.length} Clauses)
          </h2>
          <p className="text-[13px] text-[var(--ink-secondary)]">
            Your submitted URLs are crawled immediately on submission and hashed into a deterministic SHA-256 evidence digest.
          </p>
          <ol className="flex flex-col gap-2.5">
            {round.clauses.map((clause, idx) => (
              <li
                key={clause.id}
                className="recessed-well p-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--ink-primary)]">
                    {idx + 1}. {clause.title}
                  </div>
                  <div className="text-[12px] text-[var(--ink-secondary)] tabular-data mt-0.5">
                    Target: {clause.target} · Rule: {clause.rule_type}
                  </div>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-[2px] bg-[var(--surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] shrink-0">
                  {clause.required ? 'Required' : 'Optional'}
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
