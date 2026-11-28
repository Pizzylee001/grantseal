import { NextResponse } from 'next/server';
import { getStorageMode, listLedgerDisbursements, listRounds } from '@/lib/db/store';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const roundId = searchParams.get('roundId') || undefined;
    const search = searchParams.get('q') || undefined;
    const cluster = searchParams.get('cluster') || undefined;

    const [entries, rounds] = await Promise.all([
      listLedgerDisbursements({ roundId, search, cluster }),
      listRounds(),
    ]);

    return NextResponse.json({
      entries,
      rounds: rounds.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        is_sample: r.is_sample,
      })),
      storageMode: getStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load ledger.' },
      { status: 500 }
    );
  }
}
