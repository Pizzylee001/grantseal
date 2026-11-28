import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { getReceiptByIdOrCode } from '@/lib/db/store';
import { getSolanaExplorerTxUrl } from '@/lib/solana/settlement';
import { ReceiptPlate } from '@/components/grantseal/receipt-plate';
import { Skeleton } from '@/components/ui/skeleton';

async function ReceiptLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const detail = await getReceiptByIdOrCode(id);

  if (!detail) {
    return (
      <section className="chrome-plate p-8 flex flex-col items-start gap-4">
        <h1 className="text-[26px] font-bold text-[var(--ink-primary)]">
          Receipt not found
        </h1>
        <p className="text-[15px] text-[var(--ink-secondary)]">
          No sealed payout receipt matched <code className="tabular-data">{id}</code>.
        </p>
        <Link
          href="/ledger"
          className="steel-btn min-h-11 px-4 text-[14px] font-medium inline-flex items-center"
        >
          Return to Public Ledger
        </Link>
      </section>
    );
  }

  const explorerUrl = getSolanaExplorerTxUrl(
    detail.disbursement.solana_tx_signature,
    detail.disbursement.solana_cluster
  );

  return <ReceiptPlate detail={detail} explorerUrl={explorerUrl} />;
}

export default function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <Skeleton className="h-96 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
      }
    >
      <ReceiptLoader params={params} />
    </Suspense>
  );
}
