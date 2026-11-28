import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createRound, getStorageMode, listRounds } from '@/lib/db/store';
import { isValidSolanaAddress } from '@/lib/solana/settlement';

const clauseSchema = z.object({
  title: z.string().trim().min(2, 'Clause title must be at least 2 characters.').max(120),
  target: z.enum(['demo_url', 'repo_url', 'either']),
  rule_type: z.enum([
    'http_live',
    'contains_any',
    'contains_all',
    'has_license',
    'solana_reference',
    'min_words',
  ]),
  rule_config: z
    .object({
      terms: z.array(z.string().trim().min(1)).optional(),
      min_words: z.number().int().min(10).max(5000).optional(),
    })
    .default({}),
  required: z.boolean().default(true),
});

const createRoundSchema = z.object({
  title: z.string().trim().min(3, 'Round title must be at least 3 characters.').max(140),
  description: z.string().trim().min(10, 'Add a short round scope (at least 10 characters).').max(1000),
  organizer_wallet: z
    .string()
    .trim()
    .refine(isValidSolanaAddress, 'Enter a valid Solana wallet address for the organizer.'),
  vault_address: z
    .string()
    .trim()
    .refine(isValidSolanaAddress, 'Enter a valid Solana Devnet vault address.'),
  funding_tx_signature: z.string().trim().max(120).optional().nullable(),
  total_budget_sol: z.coerce.number().positive('Total budget must be greater than 0 SOL.').max(10000),
  tranche_amount_sol: z.coerce
    .number()
    .positive('Tranche amount must be greater than 0 SOL.')
    .max(1000),
  clauses: z.array(clauseSchema).min(1, 'Define at least one verifiable rubric clause.').max(12),
});

export async function GET() {
  try {
    const rounds = await listRounds();
    return NextResponse.json({
      rounds,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to list rounds.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = createRoundSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Invalid round details.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    if (parsed.data.tranche_amount_sol > parsed.data.total_budget_sol) {
      return NextResponse.json(
        { error: 'Per-submission tranche amount cannot exceed the total round budget.' },
        { status: 400 }
      );
    }

    const round = await createRound(parsed.data);
    return NextResponse.json({ round }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create round.' },
      { status: 500 }
    );
  }
}
