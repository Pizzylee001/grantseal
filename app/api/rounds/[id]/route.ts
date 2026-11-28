import { NextResponse } from 'next/server';
import { getRoundByIdOrSlug, getStorageMode } from '@/lib/db/store';
import { getDevnetBalanceSol } from '@/lib/solana/settlement';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const round = await getRoundByIdOrSlug(id);
    if (!round) {
      return NextResponse.json({ error: 'Grant round not found.' }, { status: 404 });
    }

    const vaultBalanceSol = await getDevnetBalanceSol(round.vault_address);

    return NextResponse.json({
      round,
      vaultBalanceSol,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load round.' },
      { status: 500 }
    );
  }
}
