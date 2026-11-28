'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowSquareOut,
  CheckCircle,
  Copy,
  ShieldCheck,
  SpinnerGap,
  XCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { NotarySeal } from '@/components/grantseal/notary-seal';
import { AudioTapeDeck } from '@/components/grantseal/audio-tape-deck';
import type { ReceiptDetail } from '@/lib/db/store';

interface VerifyResult {
  verified: boolean;
  hashMatches: boolean;
  recomputedSha256: string;
  recordedSha256: string;
  chainCheck: {
    checked: boolean;
    confirmedOnChain: boolean;
    memoMatchesHash: boolean;
    slot: number | null;
    blockTime: number | null;
    note: string;
  };
  verifiedAt: string;
}

export function ReceiptPlate({
  detail,
  explorerUrl,
}: {
  detail: ReceiptDetail;
  explorerUrl: string;
}) {
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);

  async function handleIndependentVerify() {
    setVerifying(true);
    try {
      const res = await fetch(
        `/api/receipts/${encodeURIComponent(detail.disbursement.receipt_code)}/verify`,
        { method: 'POST' }
      );
      const data = (await res.json()) as VerifyResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }
      setVerifyResult(data);
      if (data.hashMatches && data.chainCheck.confirmedOnChain) {
        toast.success('SHA-256 digest and Solana Devnet transaction confirmed.');
      } else if (data.hashMatches) {
        toast.info('Canonical SHA-256 digest matches; review Solana RPC note below.');
      } else {
        toast.error('Evidence digest mismatch detected.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification error.');
    } finally {
      setVerifying(false);
    }
  }

  async function copyDigest() {
    try {
      await navigator.clipboard.writeText(detail.disbursement.evidence_sha256);
      toast.success('SHA-256 digest copied.');
    } catch {
      toast.info(detail.disbursement.evidence_sha256);
    }
  }

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(detail.disbursement.created_at));

  return (
    <div className="flex flex-col gap-6 animate-plate-register">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href="/ledger"
          className="steel-btn min-h-10 px-3.5 text-[13px] font-medium inline-flex items-center"
        >
          Back to Public Ledger
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleIndependentVerify}
            disabled={verifying}
            className="stamp-btn min-h-11 px-4 text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {verifying ? (
              <SpinnerGap size={16} className="animate-spin" aria-hidden={true} />
            ) : (
              <ShieldCheck size={17} weight="bold" aria-hidden={true} />
            )}
            <span>
              {verifying
                ? 'Recomputing & Querying Devnet…'
                : 'Verify SHA-256 & Solana RPC'}
            </span>
          </button>
          <a
            href={explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="steel-btn min-h-11 px-3.5 text-[13px] font-medium inline-flex items-center gap-1.5"
          >
            <span>Solana Explorer</span>
            <ArrowSquareOut size={15} aria-hidden={true} />
          </a>
        </div>
      </div>

      {/* Archival Certificate Plate */}
      <article className="chrome-plate-active p-6 sm:p-8 flex flex-col gap-6">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5 pb-6 border-b border-[var(--border-hairline)]">
          <div className="min-w-0 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-[2px] bg-[var(--accent-crimson-tint)] text-[var(--accent-crimson)] border border-[#E5BAC3] text-[12px] font-semibold tabular-data">
                {detail.disbursement.receipt_code}
              </span>
              <span className="px-2 py-0.5 rounded-[2px] bg-[var(--surface-recessed)] text-[var(--ink-secondary)] text-[11px] font-medium tabular-data">
                Snapshot v{detail.disbursement.snapshot_version} · {detail.disbursement.solana_cluster}
              </span>
            </div>
            <h1 className="text-[28px] sm:text-[34px] font-bold text-[var(--ink-primary)] leading-tight">
              {detail.submission.project_name}
            </h1>
            <p className="text-[14px] text-[var(--ink-secondary)]">
              Disbursed under <strong>{detail.round.title}</strong> to{' '}
              <strong>{detail.submission.builder_name}</strong> on {formattedDate}.
            </p>
          </div>

          <NotarySeal status="sealed" size={92} animateStamp={true} />
        </header>

        {/* Independent Verification Result Banner */}
        {verifyResult ? (
          <section
            role="status"
            className={
              verifyResult.hashMatches && verifyResult.chainCheck.confirmedOnChain
                ? 'rounded-[4px] border border-[#B5DFD0] bg-[var(--status-pass-bg)] p-4 flex flex-col gap-1.5 text-[13px] text-[var(--status-pass)]'
                : 'rounded-[4px] border border-[#EBD2AA] bg-[var(--status-revision-bg)] p-4 flex flex-col gap-1.5 text-[13px] text-[var(--status-revision)]'
            }
          >
            <div className="font-semibold flex items-center gap-2">
              <ShieldCheck size={17} weight="bold" aria-hidden={true} />
              <span>
                {verifyResult.hashMatches
                  ? 'SHA-256 Canonical Payload Matches Stored Receipt Digest'
                  : 'SHA-256 Digest Mismatch'}
              </span>
            </div>
            <p>{verifyResult.chainCheck.note}</p>
            <p className="tabular-data text-[12px] break-all">
              Recomputed: {verifyResult.recomputedSha256}
              {verifyResult.chainCheck.slot
                ? ` · Solana Slot ${verifyResult.chainCheck.slot}`
                : ''}
            </p>
          </section>
        ) : null}

        {/* Financial & Cryptographic Fields */}
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="recessed-well p-3.5">
            <dt className="text-[11px] text-[var(--ink-secondary)]">Tranche Disbursed</dt>
            <dd className="text-[22px] font-bold text-[var(--ink-primary)] tabular-data">
              {detail.disbursement.amount_sol} SOL
            </dd>
          </div>
          <div className="recessed-well p-3.5 min-w-0">
            <dt className="text-[11px] text-[var(--ink-secondary)]">Recipient Solana Wallet</dt>
            <dd className="text-[13px] font-medium text-[var(--ink-primary)] tabular-data break-all mt-1">
              {detail.disbursement.recipient_wallet}
            </dd>
          </div>
          <div className="recessed-well p-3.5 min-w-0">
            <dt className="text-[11px] text-[var(--ink-secondary)]">Solana Transaction Signature</dt>
            <dd className="text-[12px] text-[var(--ink-primary)] tabular-data break-all mt-1">
              {detail.disbursement.solana_tx_signature}
            </dd>
          </div>
          <div className="recessed-well p-3.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[11px] text-[var(--ink-secondary)]">
                Canonical Evidence SHA-256
              </dt>
              <button
                type="button"
                onClick={copyDigest}
                className="text-[11px] text-[var(--accent-crimson)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy size={12} aria-hidden={true} />
                <span>Copy</span>
              </button>
            </div>
            <dd className="text-[12px] text-[var(--ink-primary)] tabular-data break-all mt-1">
              {detail.disbursement.evidence_sha256}
            </dd>
          </div>
        </dl>

        {/* Clause Evidence Snapshot */}
        <div className="flex flex-col gap-3">
          <h2 className="text-[18px] font-bold text-[var(--ink-primary)]">
            Attested Firecrawl Evidence (Snapshot v{detail.snapshot.version})
          </h2>
          <div className="border border-[var(--border-hairline)] rounded-[4px] divide-y divide-[var(--border-hairline)]">
            {detail.snapshot.clause_results.map((c) => (
              <div key={c.clause_id} className="p-3.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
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
                  <span className="text-[11px] font-semibold tabular-data">
                    {c.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--ink-secondary)] break-words">
                  {c.quote}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Archived Audio Brief */}
        <AudioTapeDeck
          submissionId={detail.submission.id}
          snapshotVersion={detail.snapshot.version}
          initialBriefs={detail.audioBriefs}
          readOnly={true}
        />
      </article>
    </div>
  );
}
