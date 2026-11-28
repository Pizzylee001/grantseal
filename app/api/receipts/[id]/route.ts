import { NextResponse } from 'next/server';
import { getReceiptByIdOrCode } from '@/lib/db/store';
import { getSolanaExplorerTxUrl } from '@/lib/solana/settlement';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const detail = await getReceiptByIdOrCode(id);
    if (!detail) {
      return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });
    }

    return NextResponse.json({
      ...detail,
      explorerUrl: getSolanaExplorerTxUrl(
        detail.disbursement.solana_tx_signature,
        detail.disbursement.solana_cluster
      ),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load receipt.' },
      { status: 500 }
    );
  }
}
