import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { getRoundByIdOrSlug, getStorageMode } from '@/lib/db/store';
import { getDevnetBalanceSol } from '@/lib/solana/settlement';
import { TriageDesk } from '@/components/grantseal/triage-desk';
import { Skeleton } from '@/components/ui/skeleton';

async function RoundTriageLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const round = await getRoundByIdOrSlug(id);

  if (!round) {
    return (
      <section className="chrome-plate p-8 flex flex-col items-start gap-4">
        <h1 className="text-[26px] font-bold text-[var(--ink-primary)]">
          Grant round not found
        </h1>
        <p className="text-[15px] text-[var(--ink-secondary)] max-w-[58ch]">
          No round matched <code className="tabular-data">{id}</code>. Return to the Overview to select an active round or launch a new Solana Devnet round.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="steel-btn min-h-11 px-4 text-[14px] font-medium inline-flex items-center"
          >
            Back to Overview
          </Link>
          <Link
            href="/rounds/new"
            className="stamp-btn min-h-11 px-4 text-[14px] font-semibold inline-flex items-center"
          >
            Create New Round
          </Link>
        </div>
      </section>
    );
  }

  const vaultBalanceSol = await getDevnetBalanceSol(round.vault_address);

  return (
    <TriageDesk
      initialRound={round}
      vaultBalanceSol={vaultBalanceSol}
      storageMode={getStorageMode()}
    />
  );
}

export default function RoundTriagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <Skeleton className="h-36 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
          <Skeleton className="h-96 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
        </div>
      }
    >
      <RoundTriageLoader params={params} />
    </Suspense>
  );
}
