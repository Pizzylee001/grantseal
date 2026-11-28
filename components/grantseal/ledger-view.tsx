'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowSquareOut,
  MagnifyingGlass,
  SealCheck,
} from '@phosphor-icons/react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { LedgerEntry } from '@/lib/db/store';

interface LedgerViewProps {
  entries: LedgerEntry[];
  rounds: Array<{ id: string; slug: string; title: string; is_sample?: boolean }>;
  initialQuery: string;
  initialRoundId: string;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function formatSol(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(amount);
}

export function LedgerView({
  entries,
  rounds,
  initialQuery,
  initialRoundId,
}: LedgerViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [roundFilter, setRoundFilter] = useState(initialRoundId || 'all');

  function applyFilters(nextQuery: string, nextRound: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextQuery.trim()) params.set('q', nextQuery.trim());
    else params.delete('q');

    if (nextRound && nextRound !== 'all') params.set('roundId', nextRound);
    else params.delete('roundId');

    const qs = params.toString();
    router.replace(qs ? `/ledger?${qs}` : '/ledger', { scroll: false });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyFilters(query, roundFilter);
  }

  const totalDisbursed = entries.reduce((sum, e) => sum + e.amount_sol, 0);

  return (
    <div className="flex flex-col gap-6 animate-plate-register">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] sm:text-[34px] font-bold text-[var(--ink-primary)]">
            Public Disbursement Ledger
          </h1>
          <p className="text-[15px] text-[var(--ink-secondary)] max-w-[66ch]">
            Every tranche payout sealed on Solana Devnet with its Firecrawl SHA-256 evidence digest and independently verifiable receipt.
          </p>
        </div>

        <div className="recessed-well px-4 py-2.5 flex items-center gap-5 shrink-0">
          <div>
            <div className="text-[11px] text-[var(--ink-secondary)]">Attested Payouts</div>
            <div className="text-[18px] font-bold text-[var(--ink-primary)] tabular-data">
              {entries.length}
            </div>
          </div>
          <div className="h-8 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
          <div>
            <div className="text-[11px] text-[var(--ink-secondary)]">Total Disbursed</div>
            <div className="text-[18px] font-bold text-[var(--ink-primary)] tabular-data">
              {formatSol(totalDisbursed)} SOL
            </div>
          </div>
        </div>
      </header>

      {/* URL-Synced Filter Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="chrome-plate p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
      >
        <div className="relative flex-1 min-w-0">
          <MagnifyingGlass
            size={16}
            aria-hidden={true}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-secondary)] pointer-events-none"
          />
          <Input
            type="search"
            name="q"
            aria-label="Search receipts, projects, wallets, or SHA-256 hashes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by receipt code, project, wallet, or SHA-256 hash…"
            className="pl-9 bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11"
          />
        </div>

        <Select
          value={roundFilter}
          onValueChange={(val) => {
            setRoundFilter(val);
            applyFilters(query, val);
          }}
        >
          <SelectTrigger
            aria-label="Filter by grant round"
            className="sm:w-[240px] bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11"
          >
            <SelectValue placeholder="All rounds" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All grant rounds</SelectItem>
              {rounds.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.title}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <button
          type="submit"
          className="steel-btn min-h-11 px-4 text-[13px] font-medium cursor-pointer shrink-0"
        >
          Apply Filter
        </button>
      </form>

      {entries.length === 0 ? (
        <section className="chrome-plate p-8 flex flex-col items-start gap-4">
          <h2 className="text-[22px] font-bold text-[var(--ink-primary)]">
            {query || roundFilter !== 'all'
              ? 'No receipts match the current filter'
              : 'No attested Solana Devnet payouts recorded yet'}
          </h2>
          <p className="text-[15px] text-[var(--ink-secondary)] max-w-[62ch]">
            {query || roundFilter !== 'all'
              ? 'Clear the search term or round selector to view all sealed receipts.'
              : 'GrantSeal never displays synthetic payouts. Open the Reviewer Triage Desk to verify a passing submission and execute your first attested Solana Devnet disbursement.'}
          </p>
          <div className="flex flex-wrap gap-3">
            {query || roundFilter !== 'all' ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setRoundFilter('all');
                  applyFilters('', 'all');
                }}
                className="steel-btn min-h-11 px-4 text-[14px] font-medium cursor-pointer"
              >
                Clear Filters
              </button>
            ) : null}
            <Link
              href={
                rounds[0]
                  ? `/rounds/${rounds[0].slug}`
                  : '/rounds/new'
              }
              className="stamp-btn min-h-11 px-4 text-[14px] font-semibold inline-flex items-center gap-2"
            >
              <SealCheck size={17} weight="bold" aria-hidden={true} />
              <span>Open Reviewer Triage Desk</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="chrome-plate overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-[var(--border-hairline)] bg-[var(--surface-recessed)]/60">
                <TableHead className="text-[12px] font-semibold text-[var(--ink-primary)]">
                  Receipt
                </TableHead>
                <TableHead className="text-[12px] font-semibold text-[var(--ink-primary)]">
                  Project &amp; Round
                </TableHead>
                <TableHead className="text-[12px] font-semibold text-[var(--ink-primary)]">
                  Tranche
                </TableHead>
                <TableHead className="text-[12px] font-semibold text-[var(--ink-primary)]">
                  Evidence SHA-256
                </TableHead>
                <TableHead className="text-[12px] font-semibold text-[var(--ink-primary)]">
                  Sealed At
                </TableHead>
                <TableHead className="text-right text-[12px] font-semibold text-[var(--ink-primary)]">
                  Proof
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <TableRow
                  key={entry.id}
                  className="border-b border-[var(--border-hairline)] hover:bg-[var(--surface-recessed)]/35"
                >
                  <TableCell className="tabular-data font-semibold text-[13px] text-[var(--accent-crimson)] whitespace-nowrap">
                    <Link
                      href={`/receipts/${entry.receipt_code}`}
                      className="underline underline-offset-2 hover:text-[var(--accent-crimson-hover)]"
                    >
                      {entry.receipt_code}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-[14px] text-[var(--ink-primary)]">
                      {entry.project_name}
                    </div>
                    <div className="text-[12px] text-[var(--ink-secondary)]">
                      {entry.round_title} · v{entry.snapshot_version}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-data font-semibold text-[13px] text-[var(--ink-primary)] whitespace-nowrap">
                    {formatSol(entry.amount_sol)} SOL
                  </TableCell>
                  <TableCell className="tabular-data text-[12px] text-[var(--ink-secondary)]">
                    {entry.evidence_sha256.slice(0, 14)}…
                  </TableCell>
                  <TableCell className="tabular-data text-[12px] text-[var(--ink-secondary)] whitespace-nowrap">
                    {formatDate(entry.created_at)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/receipts/${entry.receipt_code}`}
                        className="steel-btn min-h-9 px-2.5 text-[12px] font-medium inline-flex items-center"
                      >
                        Verify
                      </Link>
                      <a
                        href={`https://explorer.solana.com/tx/${entry.solana_tx_signature}?cluster=${entry.solana_cluster}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${entry.receipt_code} on Solana Explorer`}
                        className="steel-btn size-9 inline-flex items-center justify-center"
                      >
                        <ArrowSquareOut size={15} aria-hidden={true} />
                      </a>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
