import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addRevisionSnapshot,
  createRound,
  createSubmissionWithSnapshot,
  getReceiptByIdOrCode,
  getRoundByIdOrSlug,
  getStorageMode,
  listLedgerDisbursements,
  listRounds,
  recordDisbursement,
  requestSubmissionFix,
  saveAudioBrief,
} from '@/lib/db/store';
import { evaluateSubmissionEvidence } from '@/lib/audit/engine';
import type { CrawledPage } from '@/lib/types';

let tempStoreFile = '';

beforeEach(() => {
  tempStoreFile = path.join(
    os.tmpdir(),
    `grantseal-test-store-${Date.now()}-${Math.random().toString(36).slice(2)}.json`
  );
  process.env.GRANTSEAL_LOCAL_STORE_PATH = tempStoreFile;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

afterEach(() => {
  delete process.env.GRANTSEAL_LOCAL_STORE_PATH;
  if (tempStoreFile && fs.existsSync(tempStoreFile)) {
    fs.rmSync(tempStoreFile, { force: true });
  }
});

describe('GrantSeal persistence store (local file mode)', () => {
  it('reports local_file mode when Supabase env vars are absent and seeds one clearly tagged sample round', async () => {
    expect(getStorageMode()).toBe('local_file');
    const rounds = await listRounds();
    expect(rounds.length).toBeGreaterThanOrEqual(1);
    expect(rounds[0].is_sample).toBe(true);
    expect(rounds[0].clauses.length).toBeGreaterThanOrEqual(3);
  });

  it('supports the full round -> submit v1 -> request fix -> re-verify v2 -> brief -> disburse -> receipt lifecycle', async () => {
    const round = await createRound({
      title: 'Superteam Campus Micro-Grants',
      description: 'Devnet milestone payouts for student Solana tools.',
      organizer_wallet: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
      vault_address: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
      total_budget_sol: 4,
      tranche_amount_sol: 0.5,
      clauses: [
        {
          title: 'Live Demo Reachable',
          target: 'demo_url',
          rule_type: 'http_live',
          rule_config: {},
          required: true,
        },
        {
          title: 'Open-Source License',
          target: 'repo_url',
          rule_type: 'has_license',
          rule_config: {},
          required: true,
        },
      ],
    });

    const fetchedRound = await getRoundByIdOrSlug(round.id);
    expect(fetchedRound?.title).toBe('Superteam Campus Micro-Grants');
    expect(fetchedRound?.clauses).toHaveLength(2);

    const demoV1: CrawledPage = {
      url: 'https://demo.example.org',
      ok: true,
      httpStatus: 200,
      title: 'Campus Demo',
      markdown: 'Solana Devnet student tool demo running live.',
      links: [],
      crawlSource: 'firecrawl',
    };
    const repoV1: CrawledPage = {
      url: 'https://github.com/example/campus-tool',
      ok: true,
      httpStatus: 200,
      title: 'campus-tool',
      markdown: 'README without license section.',
      links: [],
      crawlSource: 'firecrawl',
    };

    const evalV1 = evaluateSubmissionEvidence({
      submissionId: 'pending-id',
      version: 1,
      clauses: round.clauses,
      demo: demoV1,
      repo: repoV1,
    });

    const submission = await createSubmissionWithSnapshot({
      round_id: round.id,
      project_name: 'Campus Fee Estimator',
      builder_name: 'Ana Rivera',
      builder_email: 'ana@example.edu',
      builder_wallet: '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV',
      wallet_provider: 'pollar',
      demo_url: demoV1.url,
      repo_url: repoV1.url,
      milestone_notes: 'First submission.',
      demoPage: demoV1,
      repoPage: repoV1,
      evaluation: evalV1,
    });

    expect(submission.status).toBe('audited_fail');
    expect(submission.current_version).toBe(1);

    const requested = await requestSubmissionFix(
      submission.id,
      'Please add an MIT LICENSE file to your GitHub repo.'
    );
    expect(requested.status).toBe('revision_requested');
    expect(requested.reviewer_feedback).toContain('MIT LICENSE');

    const repoV2: CrawledPage = {
      ...repoV1,
      markdown: 'README updated. Licensed under the MIT License.',
    };
    const evalV2 = evaluateSubmissionEvidence({
      submissionId: submission.id,
      version: 2,
      clauses: round.clauses,
      demo: demoV1,
      repo: repoV2,
      previousClauses: submission.snapshots?.[0].clause_results,
    });

    const updated = await addRevisionSnapshot({
      submissionId: submission.id,
      demo_url: demoV1.url,
      repo_url: repoV2.url,
      milestone_notes: 'Added MIT License.',
      demoPage: demoV1,
      repoPage: repoV2,
      evaluation: evalV2,
    });

    expect(updated.current_version).toBe(2);
    expect(updated.status).toBe('audited_pass');
    expect(updated.snapshots?.[0].diff_from_previous.some((d) => d.change === 'fixed')).toBe(
      true
    );

    const brief = await saveAudioBrief({
      submissionId: submission.id,
      snapshotVersion: 2,
      language: 'en',
      scriptText: 'Audit brief for Campus Fee Estimator. 2 of 2 checks passed.',
      audioBuffer: null,
      durationSeconds: 18,
      provider: 'script_only',
    });
    expect(brief.language).toBe('en');

    const receiptResult = await recordDisbursement({
      roundId: round.id,
      submissionId: submission.id,
      snapshotVersion: 2,
      recipientWallet: submission.builder_wallet,
      amountSol: 0.5,
      evidenceSha256: evalV2.evidenceSha256,
      solanaTxSignature: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
      solanaCluster: 'devnet',
      attestationMemo: `GRANTSEAL:v1|sha256=${evalV2.evidenceSha256}`,
      disbursedBy: round.organizer_wallet,
    });

    expect(receiptResult.disbursement.receipt_code).toMatch(/^GS-/);
    expect(receiptResult.round.disbursed_sol).toBe(0.5);

    const ledger = await listLedgerDisbursements({ roundId: round.id });
    expect(ledger).toHaveLength(1);
    expect(ledger[0].project_name).toBe('Campus Fee Estimator');

    const receiptDetail = await getReceiptByIdOrCode(
      receiptResult.disbursement.receipt_code
    );
    expect(receiptDetail?.disbursement.evidence_sha256).toBe(evalV2.evidenceSha256);
    expect(receiptDetail?.snapshot.version).toBe(2);
  });
});
