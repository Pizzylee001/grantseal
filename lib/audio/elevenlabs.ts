import type { ClauseDiffItem, ClauseEvaluation } from '@/lib/types';

export interface BriefScriptInput {
  projectName: string;
  roundTitle: string;
  version: number;
  trancheAmountSol: number;
  allRequiredPassed: boolean;
  language: 'en' | 'es';
  clauseResults: ClauseEvaluation[];
  diffFromPrevious: ClauseDiffItem[];
}

export function buildReviewerBriefScript(input: BriefScriptInput): string {
  const total = input.clauseResults.length;
  const passedCount = input.clauseResults.filter((c) => c.passed).length;
  const failed = input.clauseResults.filter((c) => !c.passed);
  const fixed = input.diffFromPrevious.filter((d) => d.change === 'fixed');
  const solLabel = `${Number(input.trancheAmountSol).toString()} SOL`;

  if (input.language === 'es') {
    const fixedPart =
      fixed.length > 0
        ? ` En esta revision ${input.version}, el equipo corrigio ${fixed.length} ${fixed.length === 1 ? 'regla' : 'reglas'} respecto a la version anterior.`
        : '';
    if (input.allRequiredPassed) {
      return `Resumen de auditoria para ${input.projectName} en la ronda ${input.roundTitle}. Pasaron ${passedCount} de ${total} reglas verificadas en vivo.${fixedPart} La evidencia esta firmada con SHA-256 y la entrega esta lista para sellar y liberar ${solLabel} en Solana Devnet.`;
    }
    const missingNames = failed
      .slice(0, 2)
      .map((f) => f.title)
      .join(' y ');
    return `Resumen de auditoria para ${input.projectName} en la ronda ${input.roundTitle}. Pasaron ${passedCount} de ${total} reglas en la revision ${input.version}. Falta verificar: ${missingNames}. Solicita una correccion al equipo antes de liberar ${solLabel}.`;
  }

  const fixedPart =
    fixed.length > 0
      ? ` On revision ${input.version}, the builder fixed ${fixed.length} ${fixed.length === 1 ? 'clause' : 'clauses'} since the prior crawl.`
      : '';

  if (input.allRequiredPassed) {
    return `Audit brief for ${input.projectName} in ${input.roundTitle}. ${passedCount} of ${total} live rubric checks passed.${fixedPart} The canonical SHA-256 evidence digest is ready to seal and disburse ${solLabel} on Solana Devnet.`;
  }

  const missingNames = failed
    .slice(0, 2)
    .map((f) => f.title)
    .join(' and ');
  return `Audit brief for ${input.projectName} in ${input.roundTitle}. ${passedCount} of ${total} live rubric checks passed on revision ${input.version}. Failed requirement: ${missingNames}. Request a fix from the builder before releasing ${solLabel}.`;
}

export async function synthesizeElevenLabsAudio(params: {
  scriptText: string;
  language: 'en' | 'es';
}): Promise<{
  audioBuffer: Buffer | null;
  provider: 'elevenlabs' | 'script_only';
  durationSeconds: number;
  error?: string;
}> {
  const wordCount = params.scriptText.split(/\s+/).filter(Boolean).length;
  const estimatedSeconds = Math.max(12, Math.round((wordCount / 145) * 60));
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();

  if (!apiKey) {
    return {
      audioBuffer: null,
      provider: 'script_only',
      durationSeconds: estimatedSeconds,
      error: 'ELEVENLABS_API_KEY is not configured; returning verified brief transcript only.',
    };
  }

  const voiceId =
    params.language === 'es'
      ? process.env.ELEVENLABS_VOICE_ID_ES?.trim() || 'EXAVITQu4vr4xnSDxMaL'
      : process.env.ELEVENLABS_VOICE_ID_EN?.trim() || 'JBFqnCBsd6RMkjVDRZzb';

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: params.scriptText,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.55,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        audioBuffer: null,
        provider: 'script_only',
        durationSeconds: estimatedSeconds,
        error: `ElevenLabs API returned HTTP ${response.status}: ${errText.slice(0, 160)}`,
      };
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      audioBuffer: Buffer.from(arrayBuffer),
      provider: 'elevenlabs',
      durationSeconds: estimatedSeconds,
    };
  } catch (err) {
    return {
      audioBuffer: null,
      provider: 'script_only',
      durationSeconds: estimatedSeconds,
      error:
        err instanceof Error
          ? `ElevenLabs request failed: ${err.message}`
          : 'ElevenLabs request failed.',
    };
  }
}
