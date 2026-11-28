import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSubmissionById, recordDisbursement } from '@/lib/db/store';
import {
  buildAttestationMemo,
  executeServerAttestedDisbursement,
  getSolanaCluster,
  getSolanaExplorerTxUrl,
  isValidSolanaAddress,
  verifyDevnetTransactionSignature,
} from '@/lib/solana/settlement';

const disburseSchema = z.object({
  disbursed_by: z.string().trim().min(2).max(120).optional(),
  solana_tx_signature: z.string().trim().min(32).max(128).optional(),
  allow_override: z.boolean().optional().default(false),
});

function makeReceiptCode(): string {
  const num = crypto.randomInt(1000, 9999);
  const tag = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `GS-2026-${num}-${tag}`;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const detail = await getSubmissionById(id);
    if (!detail) {
      return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
    }
    if (detail.submission.status === 'disbursed' || detail.submission.disbursement) {
      return NextResponse.json(
        { error: 'This submission has already been sealed and disbursed.' },
        { status: 409 }
      );
    }

    const latestSnapshot = detail.submission.snapshots?.[0];
    if (!latestSnapshot) {
      return NextResponse.json(
        { error: 'Cannot disburse before a Firecrawl evidence snapshot exists.' },
        { status: 400 }
      );
    }

    const raw = await request.json().catch(() => ({}));
    const parsed = disburseSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid disbursement request.' },
        { status: 400 }
      );
    }

    if (!latestSnapshot.all_required_passed && !parsed.data.allow_override) {
      return NextResponse.json(
        {
          error:
            'Required rubric clauses are still failing. Request a fix and re-verify before sealing the tranche.',
        },
        { status: 422 }
      );
    }

    if (!isValidSolanaAddress(detail.submission.builder_wallet)) {
      return NextResponse.json(
        { error: 'Builder recipient wallet is not a valid Solana public key.' },
        { status: 400 }
      );
    }

    const remainingSol = Number(
      (detail.round.total_budget_sol - detail.round.disbursed_sol).toFixed(9)
    );
    if (remainingSol < detail.round.tranche_amount_sol) {
      return NextResponse.json(
        {
          error: `Round budget exhausted (${remainingSol} SOL remaining, tranche requires ${detail.round.tranche_amount_sol} SOL).`,
        },
        { status: 422 }
      );
    }

    const receiptCode = makeReceiptCode();
    const memo = buildAttestationMemo({
      receiptCode,
      roundSlug: detail.round.slug,
      submissionId: detail.submission.id,
      snapshotVersion: latestSnapshot.version,
      evidenceSha256: latestSnapshot.evidence_sha256,
    });

    let signature: string;
    let cluster: 'devnet' | 'mainnet-beta' = getSolanaCluster();
    let disbursedBy =
      parsed.data.disbursed_by || detail.round.organizer_wallet;

    if (parsed.data.solana_tx_signature) {
      const verification = await verifyDevnetTransactionSignature({
        signature: parsed.data.solana_tx_signature,
        expectedSha256: latestSnapshot.evidence_sha256,
      });
      if (!verification.confirmedOnChain) {
        return NextResponse.json(
          {
            error: `Provided Solana transaction signature could not be confirmed on ${cluster}: ${verification.note}`,
          },
          { status: 422 }
        );
      }
      signature = parsed.data.solana_tx_signature;
    } else {
      try {
        const result = await executeServerAttestedDisbursement({
          recipientWallet: detail.submission.builder_wallet,
          amountSol: detail.round.tranche_amount_sol,
          memo,
        });
        signature = result.signature;
        cluster = result.cluster;
        disbursedBy = result.feePayer;
      } catch (solanaErr) {
        return NextResponse.json(
          {
            error:
              solanaErr instanceof Error
                ? solanaErr.message
                : 'Solana Devnet disbursement failed.',
            requiresWalletSignature: true,
            attestationMemo: memo,
            recipientWallet: detail.submission.builder_wallet,
            amountSol: detail.round.tranche_amount_sol,
          },
          { status: 422 }
        );
      }
    }

    const recorded = await recordDisbursement({
      receiptCode,
      roundId: detail.round.id,
      submissionId: detail.submission.id,
      snapshotVersion: latestSnapshot.version,
      recipientWallet: detail.submission.builder_wallet,
      amountSol: detail.round.tranche_amount_sol,
      evidenceSha256: latestSnapshot.evidence_sha256,
      solanaTxSignature: signature,
      solanaCluster: cluster,
      attestationMemo: memo,
      disbursedBy,
    });

    return NextResponse.json(
      {
        disbursement: recorded.disbursement,
        submission: recorded.submission,
        round: recorded.round,
        explorerUrl: getSolanaExplorerTxUrl(signature, cluster),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Unable to complete disbursement.',
      },
      { status: 500 }
    );
  }
}
