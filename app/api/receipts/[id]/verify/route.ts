import { NextResponse } from 'next/server';
import { computeCanonicalEvidenceHash } from '@/lib/audit/engine';
import { getReceiptByIdOrCode } from '@/lib/db/store';
import { verifyDevnetTransactionSignature } from '@/lib/solana/settlement';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const detail = await getReceiptByIdOrCode(id);
    if (!detail) {
      return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });
    }

    const recomputedSha256 = computeCanonicalEvidenceHash(
      detail.snapshot.canonical_payload
    );
    const hashMatches =
      recomputedSha256 === detail.disbursement.evidence_sha256 &&
      recomputedSha256 === detail.snapshot.evidence_sha256;

    const chainCheck = await verifyDevnetTransactionSignature({
      signature: detail.disbursement.solana_tx_signature,
      expectedSha256: detail.disbursement.evidence_sha256,
    });

    return NextResponse.json({
      verified: hashMatches && chainCheck.confirmedOnChain,
      hashMatches,
      recomputedSha256,
      recordedSha256: detail.disbursement.evidence_sha256,
      chainCheck,
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Receipt verification failed.' },
      { status: 500 }
    );
  }
}
