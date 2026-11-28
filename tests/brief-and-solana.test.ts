import { describe, expect, it } from 'vitest';
import { buildReviewerBriefScript } from '@/lib/audio/elevenlabs';
import { buildAttestationMemo, solToLamports } from '@/lib/solana/settlement';

describe('ElevenLabs Reviewer Brief Script Builder', () => {
  it('produces grounded EN and ES executive summaries without em dashes or fabricated claims', () => {
    const enScript = buildReviewerBriefScript({
      projectName: 'AnchorPay',
      roundTitle: 'Solana Student Micro-Grants',
      version: 2,
      trancheAmountSol: 0.25,
      allRequiredPassed: true,
      language: 'en',
      clauseResults: [
        {
          clause_id: '1',
          title: 'Live demo renders HTTP 200',
          target: 'demo_url',
          rule_type: 'http_live',
          required: true,
          passed: true,
          quote: 'HTTP 200',
          reason: 'Reachable',
        },
      ],
      diffFromPrevious: [
        {
          clause_id: '1',
          title: 'Live demo renders HTTP 200',
          previous_passed: false,
          current_passed: true,
          change: 'fixed',
          previous_quote: 'HTTP 502',
          current_quote: 'HTTP 200',
        },
      ],
    });

    const esScript = buildReviewerBriefScript({
      projectName: 'AnchorPay',
      roundTitle: 'Solana Student Micro-Grants',
      version: 1,
      trancheAmountSol: 0.25,
      allRequiredPassed: false,
      language: 'es',
      clauseResults: [
        {
          clause_id: '2',
          title: 'Open-source license disclosed',
          target: 'repo_url',
          rule_type: 'has_license',
          required: true,
          passed: false,
          quote: 'None found',
          reason: 'Missing license',
        },
      ],
      diffFromPrevious: [],
    });

    expect(enScript).toContain('AnchorPay');
    expect(enScript).toContain('0.25 SOL');
    expect(enScript).toContain('1 clause');
    expect(enScript).not.toContain('—');

    expect(esScript).toContain('AnchorPay');
    expect(esScript).toContain('Open-source license disclosed');
    expect(esScript).not.toContain('—');
  });
});

describe('Solana Settlement & Attestation Memo Helpers', () => {
  it('converts SOL to exact integer lamports and builds compact verifiable memo payloads', () => {
    expect(solToLamports(0.25)).toBe(250_000_000);
    expect(solToLamports(1.005)).toBe(1_005_000_000);

    const memo = buildAttestationMemo({
      receiptCode: 'GS-2026-001',
      roundSlug: 'solana-student-grants',
      submissionId: 'sub-abc123',
      snapshotVersion: 2,
      evidenceSha256: 'a'.repeat(64),
    });

    expect(memo).toContain('GRANTSEAL:v1');
    expect(memo).toContain('GS-2026-001');
    expect(memo).toContain('a'.repeat(64));
    expect(Buffer.byteLength(memo, 'utf8')).toBeLessThanOrEqual(566);
  });
});
