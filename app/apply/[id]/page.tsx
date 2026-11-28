import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { getRoundByIdOrSlug } from '@/lib/db/store';
import { BuilderPortal } from '@/components/grantseal/builder-portal';
import { Skeleton } from '@/components/ui/skeleton';

async function ApplyRoundLoader({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submission?: string }>;
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const round = await getRoundByIdOrSlug(id);

  if (!round) {
    return (
      <section className="chrome-plate p-8 flex flex-col items-start gap-4">
        <h1 className="text-[26px] font-bold text-[var(--ink-primary)]">
          Round not found
        </h1>
        <p className="text-[15px] text-[var(--ink-secondary)]">
          The requested builder submission portal (<code className="tabular-data">{id}</code>) does not exist.
        </p>
        <Link
          href="/"
          className="steel-btn min-h-11 px-4 text-[14px] font-medium inline-flex items-center"
        >
          Back to Overview
        </Link>
      </section>
    );
  }

  return (
    <BuilderPortal
      round={round}
      initialSubmissionId={sp.submission ?? null}
    />
  );
}

export default function ApplyRoundPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submission?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
          <Skeleton className="h-96 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
        </div>
      }
    >
      <ApplyRoundLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
