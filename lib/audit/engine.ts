import crypto from 'node:crypto';
import type {
  ClauseDiffItem,
  ClauseEvaluation,
  CrawledPage,
  RubricClause,
} from '@/lib/types';

function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

function extractExcerptAround(text: string, needleRegex: RegExp): string {
  const clean = normalizeWhitespace(text);
  if (!clean) return 'No readable page text captured.';
  const match = clean.match(needleRegex);
  if (!match || match.index === undefined) {
    return clean.slice(0, 180) + (clean.length > 180 ? '…' : '');
  }
  const start = Math.max(0, match.index - 55);
  const end = Math.min(clean.length, match.index + match[0].length + 95);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

function selectTargetPages(
  target: RubricClause['target'],
  demo: CrawledPage,
  repo: CrawledPage
): CrawledPage[] {
  if (target === 'demo_url') return [demo];
  if (target === 'repo_url') return [repo];
  return [demo, repo];
}

function evaluateSingleClause(
  clause: RubricClause,
  demo: CrawledPage,
  repo: CrawledPage
): ClauseEvaluation {
  const pages = selectTargetPages(clause.target, demo, repo);
  const combinedText = pages.map((p) => `${p.title}\n${p.markdown}`).join('\n');
  const combinedLinks = pages.flatMap((p) => p.links);
  const searchable = `${combinedText}\n${combinedLinks.join('\n')}`;

  if (clause.rule_type === 'http_live') {
    const passingPage = pages.find(
      (p) => p.ok && (p.httpStatus === null || (p.httpStatus >= 200 && p.httpStatus < 400))
    );
    if (passingPage) {
      const snippet = normalizeWhitespace(passingPage.markdown).slice(0, 140);
      return {
        clause_id: clause.id,
        title: clause.title,
        target: clause.target,
        rule_type: clause.rule_type,
        required: clause.required,
        passed: true,
        quote: `HTTP ${passingPage.httpStatus ?? 200} · ${passingPage.title || passingPage.url}: “${snippet || 'Rendered page reachable'}”`,
        reason: `Verified live response from ${passingPage.url}.`,
      };
    }
    const errPage = pages[0];
    return {
      clause_id: clause.id,
      title: clause.title,
      target: clause.target,
      rule_type: clause.rule_type,
      required: clause.required,
      passed: false,
      quote: errPage.error || `HTTP ${errPage.httpStatus ?? 'unreachable'} on ${errPage.url}`,
      reason: `Could not verify a live HTTP 200 response for ${errPage.url}.`,
    };
  }

  if (clause.rule_type === 'has_license') {
    const licenseRegex =
      /\b(mit license|apache[- ]2\.0|apache license|gpl[- ]?3|agpl|bsd[- ]3|isc license|mpl[- ]2\.0|unlicense|licensed under)\b|\/blob\/[^/\s]+\/license\b/i;
    const matched = licenseRegex.test(searchable);
    if (matched) {
      return {
        clause_id: clause.id,
        title: clause.title,
        target: clause.target,
        rule_type: clause.rule_type,
        required: clause.required,
        passed: true,
        quote: extractExcerptAround(searchable, licenseRegex),
        reason: 'Open-source license disclosure detected in crawled source.',
      };
    }
    return {
      clause_id: clause.id,
      title: clause.title,
      target: clause.target,
      rule_type: clause.rule_type,
      required: clause.required,
      passed: false,
      quote: 'No open-source license file or license clause found in crawled content.',
      reason: 'Add a LICENSE file or license section to the public repository.',
    };
  }

  if (clause.rule_type === 'solana_reference') {
    const solanaRegex =
      /\b(solana|devnet|anchor|explorer\.solana\.com|@solana\/web3\.js|@solana\/kit|solscan|pollar|spl[- ]token)\b|[1-9A-HJ-NP-Za-km-z]{32,44}/i;
    const strictSolanaRegex =
      /\b(solana|devnet|anchor|explorer\.solana\.com|@solana\/web3\.js|@solana\/kit|solscan|spl[- ]token|program id)\b/i;
    const matched = strictSolanaRegex.test(searchable);
    if (matched) {
      return {
        clause_id: clause.id,
        title: clause.title,
        target: clause.target,
        rule_type: clause.rule_type,
        required: clause.required,
        passed: true,
        quote: extractExcerptAround(combinedText || searchable, strictSolanaRegex),
        reason: 'Solana deployment or technical reference verified in crawled content.',
      };
    }
    void solanaRegex;
    return {
      clause_id: clause.id,
      title: clause.title,
      target: clause.target,
      rule_type: clause.rule_type,
      required: clause.required,
      passed: false,
      quote: 'No Solana, Devnet, Anchor, or explorer link found in crawled content.',
      reason: 'Document the Solana Devnet program ID or explorer link on the demo page or README.',
    };
  }

  if (clause.rule_type === 'min_words') {
    const minWords = Math.max(10, Number(clause.rule_config.min_words ?? 60));
    const words = normalizeWhitespace(combinedText).split(' ').filter(Boolean);
    const passed = words.length >= minWords;
    return {
      clause_id: clause.id,
      title: clause.title,
      target: clause.target,
      rule_type: clause.rule_type,
      required: clause.required,
      passed,
      quote: `Captured ${words.length} readable words (minimum required: ${minWords}).`,
      reason: passed
        ? `Page documentation meets the ${minWords}-word threshold.`
        : `Documentation is below ${minWords} words; expand setup or usage notes.`,
    };
  }

  const terms = (clause.rule_config.terms ?? [])
    .map((t) => t.trim())
    .filter(Boolean);

  if (clause.rule_type === 'contains_all') {
    const lower = searchable.toLowerCase();
    const missing = terms.filter((t) => !lower.includes(t.toLowerCase()));
    const passed = terms.length > 0 && missing.length === 0;
    if (passed) {
      const firstRegex = new RegExp(
        terms[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
      return {
        clause_id: clause.id,
        title: clause.title,
        target: clause.target,
        rule_type: clause.rule_type,
        required: clause.required,
        passed: true,
        quote: extractExcerptAround(searchable, firstRegex),
        reason: `Verified all required terms: ${terms.join(', ')}.`,
      };
    }
    return {
      clause_id: clause.id,
      title: clause.title,
      target: clause.target,
      rule_type: clause.rule_type,
      required: clause.required,
      passed: false,
      quote: `Missing required term(s): ${missing.join(', ') || 'none configured'}.`,
      reason: `Crawled page did not include: ${missing.join(', ')}.`,
    };
  }

  // contains_any
  const lower = searchable.toLowerCase();
  const hit = terms.find((t) => lower.includes(t.toLowerCase()));
  if (hit) {
    const hitRegex = new RegExp(hit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return {
      clause_id: clause.id,
      title: clause.title,
      target: clause.target,
      rule_type: clause.rule_type,
      required: clause.required,
      passed: true,
      quote: extractExcerptAround(searchable, hitRegex),
      reason: `Matched required keyword “${hit}”.`,
    };
  }
  return {
    clause_id: clause.id,
    title: clause.title,
    target: clause.target,
    rule_type: clause.rule_type,
    required: clause.required,
    passed: false,
    quote: `None of the expected terms (${terms.join(', ')}) appeared in crawled content.`,
    reason: `Add evidence covering at least one of: ${terms.join(', ')}.`,
  };
}

function stableSortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stableSortKeys);
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    return Object.fromEntries(entries.map(([k, v]) => [k, stableSortKeys(v)]));
  }
  return value;
}

export function computeCanonicalEvidenceHash(
  payload: Record<string, unknown>
): string {
  const canonicalJson = JSON.stringify(stableSortKeys(payload));
  return crypto.createHash('sha256').update(canonicalJson, 'utf8').digest('hex');
}

export function diffClauseEvaluations(
  previous: ClauseEvaluation[] | null | undefined,
  current: ClauseEvaluation[]
): ClauseDiffItem[] {
  const prevMap = new Map<string, ClauseEvaluation>();
  for (const item of previous ?? []) {
    prevMap.set(item.clause_id, item);
  }

  return current.map((curr) => {
    const prev = prevMap.get(curr.clause_id);
    if (!prev) {
      return {
        clause_id: curr.clause_id,
        title: curr.title,
        previous_passed: null,
        current_passed: curr.passed,
        change: 'new',
        previous_quote: null,
        current_quote: curr.quote,
      };
    }

    let change: ClauseDiffItem['change'];
    if (!prev.passed && curr.passed) change = 'fixed';
    else if (prev.passed && !curr.passed) change = 'regressed';
    else if (curr.passed) change = 'unchanged_pass';
    else change = 'unchanged_fail';

    return {
      clause_id: curr.clause_id,
      title: curr.title,
      previous_passed: prev.passed,
      current_passed: curr.passed,
      change,
      previous_quote: prev.quote,
      current_quote: curr.quote,
    };
  });
}

export function evaluateSubmissionEvidence(input: {
  submissionId: string;
  version: number;
  clauses: RubricClause[];
  demo: CrawledPage;
  repo: CrawledPage;
  previousClauses?: ClauseEvaluation[] | null;
}) {
  const orderedClauses = [...input.clauses].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  const clauseResults = orderedClauses.map((clause) =>
    evaluateSingleClause(clause, input.demo, input.repo)
  );

  const allRequiredPassed = clauseResults
    .filter((c) => c.required)
    .every((c) => c.passed);

  const diffFromPrevious = diffClauseEvaluations(
    input.previousClauses,
    clauseResults
  );

  const canonicalPayload: Record<string, unknown> = {
    schema: 'grantseal.evidence.v1',
    submission_id: input.submissionId,
    version: input.version,
    demo_url: input.demo.url,
    repo_url: input.repo.url,
    demo_http_status: input.demo.httpStatus,
    repo_http_status: input.repo.httpStatus,
    crawl_source: input.demo.crawlSource,
    all_required_passed: allRequiredPassed,
    clauses: clauseResults.map((c) => ({
      clause_id: c.clause_id,
      title: c.title,
      required: c.required,
      passed: c.passed,
      quote: c.quote,
    })),
  };

  const evidenceSha256 = computeCanonicalEvidenceHash(canonicalPayload);

  return {
    clauseResults,
    diffFromPrevious,
    allRequiredPassed,
    canonicalPayload,
    evidenceSha256,
  };
}
