import { NextResponse } from 'next/server';
import { z } from 'zod';
import { evaluateSubmissionEvidence } from '@/lib/audit/engine';
import { crawlPublicUrl, validatePublicHttpUrl } from '@/lib/audit/firecrawl';
import { addRevisionSnapshot, getSubmissionById } from '@/lib/db/store';

const reverifySchema = z.object({
  demo_url: z.string().trim().url('Enter a valid public demo URL.').optional(),
  repo_url: z.string().trim().url('Enter a valid public repository URL.').optional(),
  milestone_notes: z.string().trim().max(1500).optional(),
});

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
    if (detail.submission.status === 'disbursed') {
      return NextResponse.json(
        { error: 'Disbursed submissions are sealed and cannot be re-verified.' },
        { status: 409 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = reverifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid revision payload.' },
        { status: 400 }
      );
    }

    const demoUrl = parsed.data.demo_url || detail.submission.demo_url;
    const repoUrl = parsed.data.repo_url || detail.submission.repo_url;

    try {
      validatePublicHttpUrl(demoUrl);
      validatePublicHttpUrl(repoUrl);
    } catch (urlErr) {
      return NextResponse.json(
        { error: urlErr instanceof Error ? urlErr.message : 'Invalid public URL.' },
        { status: 400 }
      );
    }

    const [demoPage, repoPage] = await Promise.all([
      crawlPublicUrl(demoUrl),
      crawlPublicUrl(repoUrl),
    ]);

    const previousSnapshot = detail.submission.snapshots?.[0] ?? null;
    const nextVersion = detail.submission.current_version + 1;

    const evaluation = evaluateSubmissionEvidence({
      submissionId: detail.submission.id,
      version: nextVersion,
      clauses: detail.round.clauses,
      demo: demoPage,
      repo: repoPage,
      previousClauses: previousSnapshot?.clause_results ?? null,
    });

    const updated = await addRevisionSnapshot({
      submissionId: detail.submission.id,
      demo_url: demoUrl,
      repo_url: repoUrl,
      milestone_notes: parsed.data.milestone_notes,
      demoPage,
      repoPage,
      evaluation,
    });

    return NextResponse.json({ submission: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Re-verification failed.' },
      { status: 500 }
    );
  }
}
