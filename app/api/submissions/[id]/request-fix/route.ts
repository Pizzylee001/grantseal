import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSubmissionById, requestSubmissionFix } from '@/lib/db/store';

const fixSchema = z.object({
  feedback: z
    .string()
    .trim()
    .min(5, 'Write a specific fix instruction (at least 5 characters).')
    .max(1000),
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
        { error: 'Disbursed submissions cannot be sent back for revision.' },
        { status: 409 }
      );
    }

    const raw = await request.json();
    const parsed = fixSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid feedback message.' },
        { status: 400 }
      );
    }

    const submission = await requestSubmissionFix(id, parsed.data.feedback);
    return NextResponse.json({ submission });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to request fix.' },
      { status: 500 }
    );
  }
}
