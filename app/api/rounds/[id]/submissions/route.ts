import { NextResponse } from 'next/server';
import { z } from 'zod';
import { evaluateSubmissionEvidence } from '@/lib/audit/engine';
import { crawlPublicUrl, validatePublicHttpUrl } from '@/lib/audit/firecrawl';
import {
  createSubmissionWithSnapshot,
  getRoundByIdOrSlug,
} from '@/lib/db/store';
import { isValidSolanaAddress } from '@/lib/solana/settlement';

const submitSchema = z.object({
  project_name: z.string().trim().min(2, 'Enter a project name.').max(120),
  builder_name: z.string().trim().min(2, 'Enter your name or team name.').max(100),
  builder_email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .optional()
    .or(z.literal('')),
  builder_wallet: z
    .string()
    .trim()
    .refine(isValidSolanaAddress, 'Enter or connect a valid Solana wallet address.'),
  wallet_provider: z
    .enum(['pollar', 'phantom', 'solflare', 'backpack', 'manual'])
    .default('pollar'),
  demo_url: z.string().trim().url('Enter a valid public https:// demo URL.'),
  repo_url: z.string().trim().url('Enter a valid public https:// repository URL.'),
  milestone_notes: z.string().trim().max(1500).default(''),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const round = await getRoundByIdOrSlug(id);
    if (!round) {
      return NextResponse.json({ error: 'Grant round not found.' }, { status: 404 });
    }

    const raw = await request.json();
    const parsed = submitSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Invalid submission fields.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    try {
      validatePublicHttpUrl(parsed.data.demo_url);
      validatePublicHttpUrl(parsed.data.repo_url);
    } catch (urlErr) {
      return NextResponse.json(
        {
          error:
            urlErr instanceof Error
              ? urlErr.message
              : 'Submitted URLs must be publicly reachable http(s) addresses.',
        },
        { status: 400 }
      );
    }

    // Crawl live pages outside DB writes so no database lock waits on network latency.
    const [demoPage, repoPage] = await Promise.all([
      crawlPublicUrl(parsed.data.demo_url),
      crawlPublicUrl(parsed.data.repo_url),
    ]);

    const previewEvaluation = evaluateSubmissionEvidence({
      submissionId: 'pending',
      version: 1,
      clauses: round.clauses,
      demo: demoPage,
      repo: repoPage,
    });

    const submission = await createSubmissionWithSnapshot({
      round_id: round.id,
      project_name: parsed.data.project_name,
      builder_name: parsed.data.builder_name,
      builder_email: parsed.data.builder_email || null,
      builder_wallet: parsed.data.builder_wallet,
      wallet_provider: parsed.data.wallet_provider,
      demo_url: parsed.data.demo_url,
      repo_url: parsed.data.repo_url,
      milestone_notes: parsed.data.milestone_notes,
      demoPage,
      repoPage,
      evaluation: previewEvaluation,
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to audit and save submission.',
      },
      { status: 500 }
    );
  }
}
