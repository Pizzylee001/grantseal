import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { listRounds } from '@/lib/db/store';
import { Skeleton } from '@/components/ui/skeleton';

async function RoundsIndexRedirect() {
  await connection();
  const rounds = await listRounds();
  if (rounds.length > 0) {
    redirect(`/rounds/${rounds[0].slug}`);
  }
  redirect('/rounds/new');
  return null;
}

export default function RoundsIndexPage() {
  return (
    <Suspense
      fallback={
        <Skeleton className="h-64 w-full rounded-[4px] bg-[var(--surface-recessed)]" />
      }
    >
      <RoundsIndexRedirect />
    </Suspense>
  );
}
