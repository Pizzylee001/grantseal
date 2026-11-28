import { Suspense } from 'react';
import { connection } from 'next/server';
import { listLedgerDisbursements, listRounds } from '@/lib/db/store';
import { LedgerView } from '@/components/grantseal/ledger-view';
import { Skeleton } from '@/components/ui/skeleton';

async function LedgerLoader({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; roundId?: string; cluster?: string }>;
}) {
  await connection();
  const sp = await searchParams;
  const [entries, rounds] = await Promise.all([
    listLedgerDisbursements({
      search: sp.q,
      roundId: sp.roundId,
      cluster: sp.cluster,
    }),
    listRounds(),
  ]);

  return (
    <LedgerView
      entries={entries}
      rounds={rounds.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        is_sample: r.is_sample,
      }))}
      initialQuery={sp.q ?? ''}
      initialRoundId={sp.roundId ?? ''}
    />
  );
}

export default function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; roundId?: string; cluster?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <Skeleton className="h-96 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
      }
    >
      <LedgerLoader searchParams={searchParams} />
    </Suspense>
  );
}
