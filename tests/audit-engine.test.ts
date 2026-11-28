import { describe, expect, it } from 'vitest';
import {
  evaluateSubmissionEvidence,
  computeCanonicalEvidenceHash,
  diffClauseEvaluations,
} from '@/lib/audit/engine';
import type { CrawledPage, RubricClause } from '@/lib/types';

const sampleClauses: RubricClause[] = [
  {
    id: 'c-live',
    sort_order: 1,
    title: 'Live demo renders HTTP 200',
    target: 'demo_url',
    rule_type: 'http_live',
    rule_config: {},
    required: true,
  },
  {
    id: 'c-solana',
    sort_order: 2,
    title: 'Solana Devnet deployment referenced',
    target: 'either',
    rule_type: 'solana_reference',
    rule_config: {},
    required: true,
  },
  {
    id: 'c-license',
    sort_order: 3,
    title: 'Open-source license disclosed',
    target: 'repo_url',
    rule_type: 'has_license',
    rule_config: {},
    required: true,
  },
  {
    id: 'c-terms',
    sort_order: 4,
    title: 'Setup instructions include install and run steps',
    target: 'repo_url',
    rule_type: 'contains_all',
    rule_config: { terms: ['install', 'devnet'] },
    required: true,
  },
];

describe('GrantSeal Audit Engine', () => {
  it('evaluates passing demo and GitHub pages with quoted excerpts and deterministic SHA-256', () => {
    const demo: CrawledPage = {
      url: 'https://demo.example.org',
      ok: true,
      httpStatus: 200,
      title: 'AnchorPay Live App',
      markdown:
        '# AnchorPay\nInstant milestone checkout on Solana Devnet with embedded wallets and real-time explorer verification.',
      links: ['https://explorer.solana.com/?cluster=devnet'],
      crawlSource: 'firecrawl',
    };

    const repo: CrawledPage = {
      url: 'https://github.com/example/anchorpay',
      ok: true,
      httpStatus: 200,
      title: 'example/anchorpay',
      markdown:
        '# AnchorPay\nRun `npm install` then point RPC at Solana Devnet. Program ID: 98UQvVXX8Zm3AGt9V3uiYYTWYFtDUbvEt6MwK2izLhmd. Licensed under the MIT License.',
      links: ['https://github.com/example/anchorpay/blob/main/LICENSE'],
      crawlSource: 'firecrawl',
    };

    const resultA = evaluateSubmissionEvidence({
      submissionId: 'sub-1',
      version: 1,
      clauses: sampleClauses,
      demo,
      repo,
    });

    const resultB = evaluateSubmissionEvidence({
      submissionId: 'sub-1',
      version: 1,
      clauses: sampleClauses,
      demo,
      repo,
    });

    expect(resultA.allRequiredPassed).toBe(true);
    expect(resultA.clauseResults).toHaveLength(4);
    expect(resultA.clauseResults.every((c) => c.passed)).toBe(true);
    expect(resultA.clauseResults[2].quote.toLowerCase()).toContain('mit');
    expect(resultA.evidenceSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(resultA.evidenceSha256).toBe(resultB.evidenceSha256);
    expect(computeCanonicalEvidenceHash(resultA.canonicalPayload)).toBe(
      resultA.evidenceSha256
    );
  });

  it('catches failed clauses and produces an accurate v1-to-v2 diff when fixed', () => {
    const demo: CrawledPage = {
      url: 'https://demo.example.org',
      ok: true,
      httpStatus: 200,
      title: 'Campus Vote',
      markdown: 'Campus Vote live ballot interface.',
      links: [],
      crawlSource: 'firecrawl',
    };

    const repoV1: CrawledPage = {
      url: 'https://github.com/example/vote',
      ok: true,
      httpStatus: 200,
      title: 'example/vote',
      markdown: 'Run npm install to test on Solana devnet.',
      links: [],
      crawlSource: 'firecrawl',
    };

    const repoV2: CrawledPage = {
      ...repoV1,
      markdown:
        'Run npm install to test on Solana devnet. Published under Apache-2.0 License.',
    };

    const v1 = evaluateSubmissionEvidence({
      submissionId: 'sub-2',
      version: 1,
      clauses: sampleClauses,
      demo,
      repo: repoV1,
    });

    expect(v1.allRequiredPassed).toBe(false);
    const licenseV1 = v1.clauseResults.find((c) => c.clause_id === 'c-license');
    expect(licenseV1?.passed).toBe(false);

    const v2 = evaluateSubmissionEvidence({
      submissionId: 'sub-2',
      version: 2,
      clauses: sampleClauses,
      demo,
      repo: repoV2,
    });

    expect(v2.allRequiredPassed).toBe(true);

    const diff = diffClauseEvaluations(v1.clauseResults, v2.clauseResults);
    const licenseDiff = diff.find((d) => d.clause_id === 'c-license');
    expect(licenseDiff?.change).toBe('fixed');
    expect(licenseDiff?.previous_passed).toBe(false);
    expect(licenseDiff?.current_passed).toBe(true);
  });
});
