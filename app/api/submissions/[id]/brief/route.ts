import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildReviewerBriefScript,
  synthesizeElevenLabsAudio,
} from '@/lib/audio/elevenlabs';
import { getSubmissionById, saveAudioBrief } from '@/lib/db/store';

const briefSchema = z.object({
  language: z.enum(['en', 'es']).default('en'),
  forceRegenerate: z.boolean().optional().default(false),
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

    const body = await request.json().catch(() => ({}));
    const parsed = briefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid brief request.' },
        { status: 400 }
      );
    }

    const latestSnapshot = detail.submission.snapshots?.[0];
    if (!latestSnapshot) {
      return NextResponse.json(
        { error: 'No crawl snapshot exists yet for this submission.' },
        { status: 400 }
      );
    }

    const cached = detail.submission.audio_briefs?.find(
      (b) =>
        b.snapshot_version === latestSnapshot.version &&
        b.language === parsed.data.language
    );

    if (cached && !parsed.data.forceRegenerate) {
      const hasElevenLabsKey = Boolean(process.env.ELEVENLABS_API_KEY?.trim());
      if (cached.audio_url || !hasElevenLabsKey) {
        return NextResponse.json({
          brief: cached,
          cached: true,
        });
      }
    }

    const scriptText = buildReviewerBriefScript({
      projectName: detail.submission.project_name,
      roundTitle: detail.round.title,
      version: latestSnapshot.version,
      trancheAmountSol: detail.round.tranche_amount_sol,
      allRequiredPassed: latestSnapshot.all_required_passed,
      language: parsed.data.language,
      clauseResults: latestSnapshot.clause_results,
      diffFromPrevious: latestSnapshot.diff_from_previous,
    });

    const synthesis = await synthesizeElevenLabsAudio({
      scriptText,
      language: parsed.data.language,
    });

    const saved = await saveAudioBrief({
      submissionId: detail.submission.id,
      snapshotVersion: latestSnapshot.version,
      language: parsed.data.language,
      scriptText,
      audioBuffer: synthesis.audioBuffer,
      durationSeconds: synthesis.durationSeconds,
      provider: synthesis.provider,
    });

    return NextResponse.json({
      brief: saved,
      cached: false,
      notice: synthesis.error ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to generate audio brief.' },
      { status: 500 }
    );
  }
}
