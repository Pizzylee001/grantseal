import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { evaluateSubmissionEvidence } from '@/lib/audit/engine';
import type {
  AudioBrief,
  ClauseDiffItem,
  ClauseEvaluation,
  CrawledPage,
  CrawlSnapshot,
  Disbursement,
  GrantRound,
  RubricClause,
  Submission,
} from '@/lib/types';

export type StorageMode = 'supabase' | 'local_file';

export interface LedgerEntry extends Disbursement {
  round_title: string;
  round_slug: string;
  project_name: string;
  builder_name: string;
  demo_url: string;
  repo_url: string;
}

export interface ReceiptDetail {
  disbursement: Disbursement;
  round: GrantRound;
  submission: Submission;
  snapshot: CrawlSnapshot;
  audioBriefs: AudioBrief[];
}

interface LocalStoreData {
  rounds: GrantRound[];
  submissions: Submission[];
  snapshots: CrawlSnapshot[];
  audioBriefs: AudioBrief[];
  disbursements: Disbursement[];
}

interface EvaluationBundle {
  clauseResults: ClauseEvaluation[];
  diffFromPrevious: ClauseDiffItem[];
  allRequiredPassed: boolean;
  canonicalPayload: Record<string, unknown>;
  evidenceSha256: string;
}

export function getStorageMode(): StorageMode {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return url && key ? 'supabase' : 'local_file';
}

function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new Error('Supabase server credentials are not configured.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getLocalStorePath(): string {
  return (
    process.env.GRANTSEAL_LOCAL_STORE_PATH?.trim() ||
    path.join(process.cwd(), '.grantseal-local-store.json')
  );
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base || 'grant-round'}-${suffix}`;
}

function makeReceiptCode(): string {
  const num = crypto.randomInt(1000, 9999);
  const tag = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `GS-2026-${num}-${tag}`;
}

function buildSeedStore(): LocalStoreData {
  const now = new Date().toISOString();
  const roundId = '11111111-1111-4111-8111-111111111101';
  const clauses: RubricClause[] = [
    {
      id: '22222222-2222-4222-8222-222222222201',
      round_id: roundId,
      sort_order: 0,
      title: 'Live Demo Reachable',
      target: 'demo_url',
      rule_type: 'http_live',
      rule_config: {},
      required: true,
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      round_id: roundId,
      sort_order: 1,
      title: 'Solana Devnet Reference',
      target: 'either',
      rule_type: 'solana_reference',
      rule_config: {},
      required: true,
    },
    {
      id: '22222222-2222-4222-8222-222222222203',
      round_id: roundId,
      sort_order: 2,
      title: 'Open-Source License',
      target: 'repo_url',
      rule_type: 'has_license',
      rule_config: {},
      required: true,
    },
    {
      id: '22222222-2222-4222-8222-222222222204',
      round_id: roundId,
      sort_order: 3,
      title: 'Setup Documentation',
      target: 'repo_url',
      rule_type: 'min_words',
      rule_config: { min_words: 30 },
      required: false,
    },
  ];

  const sampleRound: GrantRound = {
    id: roundId,
    slug: 'dev3pack-builder-tranche-01',
    title: 'Sample Preview Round: Dev3pack Builder Tranche 01',
    description:
      'Sample preview round demonstrating live rubric checks, v1 to v2 revision diffs, spoken briefs, and Solana Devnet attestation. Create your own round or submit a real URL to test live.',
    organizer_wallet: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
    vault_address: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
    funding_tx_signature: null,
    total_budget_sol: 2.5,
    disbursed_sol: 0,
    tranche_amount_sol: 0.25,
    status: 'open',
    created_at: now,
    updated_at: now,
    clauses,
    is_sample: true,
  };

  // Submission 1: sample v1 (failed license) -> v2 (fixed license, ready to seal)
  const sub1Id = '33333333-3333-4333-8333-333333333301';
  const s1Demo: CrawledPage = {
    url: 'https://solana.com/developers',
    ok: true,
    httpStatus: 200,
    title: 'Solana Memo Notarizer (Sample Specimen)',
    markdown:
      'Solana Devnet memo notarization demo built with @solana/web3.js and Anchor. Verifies SHA-256 digests directly against explorer.solana.com transactions.',
    links: ['https://explorer.solana.com/?cluster=devnet'],
    crawlSource: 'firecrawl',
  };
  const s1RepoV1: CrawledPage = {
    url: 'https://github.com/solana-labs/solana-program-library',
    ok: true,
    httpStatus: 200,
    title: 'memo-notarizer (v1 snapshot)',
    markdown:
      'Solana Devnet proof-of-delivery notarizer CLI and Next.js frontend. Run npm install and npm run dev with NEXT_PUBLIC_SOLANA_RPC_URL pointing at Devnet.',
    links: [],
    crawlSource: 'firecrawl',
  };
  const s1RepoV2: CrawledPage = {
    ...s1RepoV1,
    title: 'memo-notarizer (v2 snapshot)',
    markdown:
      'Solana Devnet proof-of-delivery notarizer CLI and Next.js frontend. Run npm install and npm run dev with NEXT_PUBLIC_SOLANA_RPC_URL pointing at Devnet. Released under the MIT License in LICENSE.md.',
  };

  const s1EvalV1 = evaluateSubmissionEvidence({
    submissionId: sub1Id,
    version: 1,
    clauses,
    demo: s1Demo,
    repo: s1RepoV1,
  });
  const s1EvalV2 = evaluateSubmissionEvidence({
    submissionId: sub1Id,
    version: 2,
    clauses,
    demo: s1Demo,
    repo: s1RepoV2,
    previousClauses: s1EvalV1.clauseResults,
  });

  const sub1: Submission = {
    id: sub1Id,
    round_id: roundId,
    project_name: 'Memo Notarizer (Sample)',
    builder_name: 'Sample Builder A',
    builder_email: 'builder-a@sample.local',
    builder_wallet: '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV',
    wallet_provider: 'pollar',
    demo_url: s1Demo.url,
    repo_url: s1RepoV2.url,
    milestone_notes:
      'Revision 2 added MIT License to the repository after reviewer feedback.',
    status: 'audited_pass',
    reviewer_feedback:
      'Add an explicit open-source LICENSE file before we release the Devnet tranche.',
    current_version: 2,
    latest_evidence_hash: s1EvalV2.evidenceSha256,
    created_at: now,
    updated_at: now,
  };

  const snap1v1: CrawlSnapshot = {
    id: '44444444-4444-4444-8444-444444444401',
    submission_id: sub1Id,
    version: 1,
    crawl_source: 'firecrawl',
    demo_http_status: 200,
    repo_http_status: 200,
    demo_title: s1Demo.title,
    repo_title: s1RepoV1.title,
    demo_excerpt: s1Demo.markdown,
    repo_excerpt: s1RepoV1.markdown,
    clause_results: s1EvalV1.clauseResults,
    diff_from_previous: [],
    all_required_passed: s1EvalV1.allRequiredPassed,
    evidence_sha256: s1EvalV1.evidenceSha256,
    canonical_payload: s1EvalV1.canonicalPayload,
    created_at: now,
  };

  const snap1v2: CrawlSnapshot = {
    id: '44444444-4444-4444-8444-444444444402',
    submission_id: sub1Id,
    version: 2,
    crawl_source: 'firecrawl',
    demo_http_status: 200,
    repo_http_status: 200,
    demo_title: s1Demo.title,
    repo_title: s1RepoV2.title,
    demo_excerpt: s1Demo.markdown,
    repo_excerpt: s1RepoV2.markdown,
    clause_results: s1EvalV2.clauseResults,
    diff_from_previous: s1EvalV2.diffFromPrevious,
    all_required_passed: s1EvalV2.allRequiredPassed,
    evidence_sha256: s1EvalV2.evidenceSha256,
    canonical_payload: s1EvalV2.canonicalPayload,
    created_at: now,
  };

  // Submission 2: sample v1 failing Solana reference + License, awaiting fix
  const sub2Id = '33333333-3333-4333-8333-333333333302';
  const s2Demo: CrawledPage = {
    url: 'https://example.org',
    ok: true,
    httpStatus: 200,
    title: 'Campus Study Escrow (Sample)',
    markdown: 'Landing page for student cohort escrow workspace.',
    links: [],
    crawlSource: 'firecrawl',
  };
  const s2Repo: CrawledPage = {
    url: 'https://github.com/example/campus-study-escrow',
    ok: true,
    httpStatus: 200,
    title: 'campus-study-escrow',
    markdown: 'Work in progress repository. Setup instructions coming soon.',
    links: [],
    crawlSource: 'firecrawl',
  };
  const s2EvalV1 = evaluateSubmissionEvidence({
    submissionId: sub2Id,
    version: 1,
    clauses,
    demo: s2Demo,
    repo: s2Repo,
  });

  const sub2: Submission = {
    id: sub2Id,
    round_id: roundId,
    project_name: 'Campus Study Escrow (Sample)',
    builder_name: 'Sample Builder B',
    builder_email: 'builder-b@sample.local',
    builder_wallet: '6sbzC1eH4FTujJXWj51eQe25cYvr4xfXbJ1vAj7j2k5J',
    wallet_provider: 'phantom',
    demo_url: s2Demo.url,
    repo_url: s2Repo.url,
    milestone_notes: 'Initial deployment for milestone review.',
    status: 'audited_fail',
    reviewer_feedback: null,
    current_version: 1,
    latest_evidence_hash: s2EvalV1.evidenceSha256,
    created_at: now,
    updated_at: now,
  };

  const snap2v1: CrawlSnapshot = {
    id: '44444444-4444-4444-8444-444444444403',
    submission_id: sub2Id,
    version: 1,
    crawl_source: 'firecrawl',
    demo_http_status: 200,
    repo_http_status: 200,
    demo_title: s2Demo.title,
    repo_title: s2Repo.title,
    demo_excerpt: s2Demo.markdown,
    repo_excerpt: s2Repo.markdown,
    clause_results: s2EvalV1.clauseResults,
    diff_from_previous: [],
    all_required_passed: s2EvalV1.allRequiredPassed,
    evidence_sha256: s2EvalV1.evidenceSha256,
    canonical_payload: s2EvalV1.canonicalPayload,
    created_at: now,
  };

  return {
    rounds: [sampleRound],
    submissions: [sub1, sub2],
    snapshots: [snap1v1, snap1v2, snap2v1],
    audioBriefs: [],
    disbursements: [],
  };
}

function readLocalStore(): LocalStoreData {
  const filePath = getLocalStorePath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    const seed = buildSeedStore();
    fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8');
  return JSON.parse(raw) as LocalStoreData;
}

function writeLocalStore(data: LocalStoreData): void {
  const filePath = getLocalStorePath();
  fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(data, null, 2), 'utf8');
}

function hydrateLocalSubmission(
  sub: Submission,
  store: LocalStoreData
): Submission {
  const snapshots = store.snapshots
    .filter((s) => s.submission_id === sub.id)
    .sort((a, b) => b.version - a.version);
  const audioBriefs = store.audioBriefs
    .filter((b) => b.submission_id === sub.id)
    .sort((a, b) => b.snapshot_version - a.snapshot_version);
  const disbursement =
    store.disbursements.find((d) => d.submission_id === sub.id) ?? null;

  return {
    ...sub,
    snapshots,
    audio_briefs: audioBriefs,
    disbursement,
  };
}

function hydrateLocalRound(round: GrantRound, store: LocalStoreData): GrantRound {
  const submissions = store.submissions
    .filter((s) => s.round_id === round.id)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map((s) => hydrateLocalSubmission(s, store));

  return {
    ...round,
    clauses: [...round.clauses].sort((a, b) => a.sort_order - b.sort_order),
    submissions,
  };
}

export async function listRounds(): Promise<GrantRound[]> {
  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    return store.rounds
      .map((r) => hydrateLocalRound(r, store))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const supabase = getSupabaseAdmin();
  const { data: rounds, error } = await supabase
    .from('rounds')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to list rounds: ${error.message}`);
  if (!rounds || rounds.length === 0) return [];

  const roundIds = rounds.map((r) => r.id as string);
  const [{ data: clauses }, { data: submissions }] = await Promise.all([
    supabase
      .from('rubric_clauses')
      .select('*')
      .in('round_id', roundIds)
      .order('sort_order', { ascending: true }),
    supabase
      .from('submissions')
      .select('*')
      .in('round_id', roundIds)
      .order('updated_at', { ascending: false }),
  ]);

  const clausesByRound = new Map<string, RubricClause[]>();
  for (const c of (clauses ?? []) as RubricClause[]) {
    const list = clausesByRound.get(c.round_id ?? '') ?? [];
    list.push(c);
    clausesByRound.set(c.round_id ?? '', list);
  }

  const subsByRound = new Map<string, Submission[]>();
  for (const s of (submissions ?? []) as Submission[]) {
    const list = subsByRound.get(s.round_id) ?? [];
    list.push(s);
    subsByRound.set(s.round_id, list);
  }

  return rounds.map((r) => ({
    ...(r as GrantRound),
    total_budget_sol: Number(r.total_budget_sol),
    disbursed_sol: Number(r.disbursed_sol),
    tranche_amount_sol: Number(r.tranche_amount_sol),
    clauses: clausesByRound.get(r.id as string) ?? [],
    submissions: subsByRound.get(r.id as string) ?? [],
  }));
}

export async function getRoundByIdOrSlug(
  idOrSlug: string
): Promise<GrantRound | null> {
  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const found = store.rounds.find(
      (r) => r.id === idOrSlug || r.slug === idOrSlug
    );
    return found ? hydrateLocalRound(found, store) : null;
  }

  const supabase = getSupabaseAdmin();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      idOrSlug
    );

  const query = supabase.from('rounds').select('*');
  const { data: round, error } = isUuid
    ? await query.eq('id', idOrSlug).maybeSingle()
    : await query.eq('slug', idOrSlug).maybeSingle();

  if (error) throw new Error(`Failed to fetch round: ${error.message}`);
  if (!round) return null;

  const [{ data: clauses }, { data: submissions }] = await Promise.all([
    supabase
      .from('rubric_clauses')
      .select('*')
      .eq('round_id', round.id)
      .order('sort_order', { ascending: true }),
    supabase
      .from('submissions')
      .select('*')
      .eq('round_id', round.id)
      .order('updated_at', { ascending: false }),
  ]);

  const subList = (submissions ?? []) as Submission[];
  const subIds = subList.map((s) => s.id);

  let snapshots: CrawlSnapshot[] = [];
  let audioBriefs: AudioBrief[] = [];
  let disbursements: Disbursement[] = [];

  if (subIds.length > 0) {
    const [snapsRes, briefsRes, disbRes] = await Promise.all([
      supabase
        .from('crawl_snapshots')
        .select('*')
        .in('submission_id', subIds)
        .order('version', { ascending: false }),
      supabase
        .from('audio_briefs')
        .select('*')
        .in('submission_id', subIds)
        .order('snapshot_version', { ascending: false }),
      supabase
        .from('disbursements')
        .select('*')
        .in('submission_id', subIds),
    ]);
    snapshots = (snapsRes.data ?? []) as CrawlSnapshot[];
    audioBriefs = (briefsRes.data ?? []) as AudioBrief[];
    disbursements = ((disbRes.data ?? []) as Disbursement[]).map((d) => ({
      ...d,
      amount_sol: Number(d.amount_sol),
    }));
  }

  const snapsBySub = new Map<string, CrawlSnapshot[]>();
  for (const s of snapshots) {
    const arr = snapsBySub.get(s.submission_id) ?? [];
    arr.push(s);
    snapsBySub.set(s.submission_id, arr);
  }
  const briefsBySub = new Map<string, AudioBrief[]>();
  for (const b of audioBriefs) {
    const arr = briefsBySub.get(b.submission_id) ?? [];
    arr.push(b);
    briefsBySub.set(b.submission_id, arr);
  }
  const disbBySub = new Map<string, Disbursement>();
  for (const d of disbursements) {
    disbBySub.set(d.submission_id, d);
  }

  return {
    ...(round as GrantRound),
    total_budget_sol: Number(round.total_budget_sol),
    disbursed_sol: Number(round.disbursed_sol),
    tranche_amount_sol: Number(round.tranche_amount_sol),
    clauses: (clauses ?? []) as RubricClause[],
    submissions: subList.map((sub) => ({
      ...sub,
      snapshots: snapsBySub.get(sub.id) ?? [],
      audio_briefs: briefsBySub.get(sub.id) ?? [],
      disbursement: disbBySub.get(sub.id) ?? null,
    })),
  };
}

export async function createRound(input: {
  title: string;
  description: string;
  organizer_wallet: string;
  vault_address: string;
  funding_tx_signature?: string | null;
  total_budget_sol: number;
  tranche_amount_sol: number;
  clauses: Array<{
    title: string;
    target: RubricClause['target'];
    rule_type: RubricClause['rule_type'];
    rule_config: RubricClause['rule_config'];
    required: boolean;
  }>;
}): Promise<GrantRound> {
  const now = new Date().toISOString();
  const slug = slugify(input.title);

  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const roundId = crypto.randomUUID();
    const clauses: RubricClause[] = input.clauses.map((c, idx) => ({
      id: crypto.randomUUID(),
      round_id: roundId,
      sort_order: idx,
      title: c.title,
      target: c.target,
      rule_type: c.rule_type,
      rule_config: c.rule_config,
      required: c.required,
    }));

    const round: GrantRound = {
      id: roundId,
      slug,
      title: input.title,
      description: input.description,
      organizer_wallet: input.organizer_wallet,
      vault_address: input.vault_address,
      funding_tx_signature: input.funding_tx_signature ?? null,
      total_budget_sol: input.total_budget_sol,
      disbursed_sol: 0,
      tranche_amount_sol: input.tranche_amount_sol,
      status: 'open',
      created_at: now,
      updated_at: now,
      clauses,
      submissions: [],
      is_sample: false,
    };

    store.rounds.unshift(round);
    writeLocalStore(store);
    return round;
  }

  const supabase = getSupabaseAdmin();
  const { data: round, error: roundErr } = await supabase
    .from('rounds')
    .insert({
      slug,
      title: input.title,
      description: input.description,
      organizer_wallet: input.organizer_wallet,
      vault_address: input.vault_address,
      funding_tx_signature: input.funding_tx_signature ?? null,
      total_budget_sol: input.total_budget_sol,
      tranche_amount_sol: input.tranche_amount_sol,
      status: 'open',
    })
    .select('*')
    .single();

  if (roundErr || !round) {
    throw new Error(`Failed to create round: ${roundErr?.message ?? 'unknown'}`);
  }

  const clauseRows = input.clauses.map((c, idx) => ({
    round_id: round.id,
    sort_order: idx,
    title: c.title,
    target: c.target,
    rule_type: c.rule_type,
    rule_config: c.rule_config,
    required: c.required,
  }));

  const { data: createdClauses, error: clauseErr } = await supabase
    .from('rubric_clauses')
    .insert(clauseRows)
    .select('*');

  if (clauseErr) {
    throw new Error(`Failed to create rubric clauses: ${clauseErr.message}`);
  }

  return {
    ...(round as GrantRound),
    total_budget_sol: Number(round.total_budget_sol),
    disbursed_sol: Number(round.disbursed_sol),
    tranche_amount_sol: Number(round.tranche_amount_sol),
    clauses: (createdClauses ?? []) as RubricClause[],
    submissions: [],
  };
}

export async function createSubmissionWithSnapshot(input: {
  round_id: string;
  project_name: string;
  builder_name: string;
  builder_email?: string | null;
  builder_wallet: string;
  wallet_provider: Submission['wallet_provider'];
  demo_url: string;
  repo_url: string;
  milestone_notes: string;
  demoPage: CrawledPage;
  repoPage: CrawledPage;
  evaluation: EvaluationBundle;
}): Promise<Submission> {
  const now = new Date().toISOString();
  const status: Submission['status'] = input.evaluation.allRequiredPassed
    ? 'audited_pass'
    : 'audited_fail';

  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const submissionId = crypto.randomUUID();

    // Recompute canonical payload with the persisted submission ID so receipt hash verification always matches.
    const finalEval = evaluateSubmissionEvidence({
      submissionId,
      version: 1,
      clauses:
        store.rounds.find((r) => r.id === input.round_id)?.clauses ?? [],
      demo: input.demoPage,
      repo: input.repoPage,
    });

    const submission: Submission = {
      id: submissionId,
      round_id: input.round_id,
      project_name: input.project_name,
      builder_name: input.builder_name,
      builder_email: input.builder_email ?? null,
      builder_wallet: input.builder_wallet,
      wallet_provider: input.wallet_provider,
      demo_url: input.demo_url,
      repo_url: input.repo_url,
      milestone_notes: input.milestone_notes,
      status: finalEval.allRequiredPassed ? 'audited_pass' : 'audited_fail',
      reviewer_feedback: null,
      current_version: 1,
      latest_evidence_hash: finalEval.evidenceSha256,
      created_at: now,
      updated_at: now,
    };

    const snapshot: CrawlSnapshot = {
      id: crypto.randomUUID(),
      submission_id: submissionId,
      version: 1,
      crawl_source: input.demoPage.crawlSource,
      demo_http_status: input.demoPage.httpStatus,
      repo_http_status: input.repoPage.httpStatus,
      demo_title: input.demoPage.title,
      repo_title: input.repoPage.title,
      demo_excerpt: input.demoPage.markdown.slice(0, 800),
      repo_excerpt: input.repoPage.markdown.slice(0, 800),
      clause_results: finalEval.clauseResults,
      diff_from_previous: [],
      all_required_passed: finalEval.allRequiredPassed,
      evidence_sha256: finalEval.evidenceSha256,
      canonical_payload: finalEval.canonicalPayload,
      created_at: now,
    };

    store.submissions.unshift(submission);
    store.snapshots.unshift(snapshot);
    writeLocalStore(store);
    return hydrateLocalSubmission(submission, store);
  }

  const supabase = getSupabaseAdmin();
  const { data: clausesData } = await supabase
    .from('rubric_clauses')
    .select('*')
    .eq('round_id', input.round_id)
    .order('sort_order', { ascending: true });

  const { data: createdSub, error: subErr } = await supabase
    .from('submissions')
    .insert({
      round_id: input.round_id,
      project_name: input.project_name,
      builder_name: input.builder_name,
      builder_email: input.builder_email ?? null,
      builder_wallet: input.builder_wallet,
      wallet_provider: input.wallet_provider,
      demo_url: input.demo_url,
      repo_url: input.repo_url,
      milestone_notes: input.milestone_notes,
      status,
      current_version: 1,
      latest_evidence_hash: input.evaluation.evidenceSha256,
    })
    .select('*')
    .single();

  if (subErr || !createdSub) {
    throw new Error(
      `Failed to create submission: ${subErr?.message ?? 'unknown'}`
    );
  }

  const finalEval = evaluateSubmissionEvidence({
    submissionId: createdSub.id as string,
    version: 1,
    clauses: (clausesData ?? []) as RubricClause[],
    demo: input.demoPage,
    repo: input.repoPage,
  });

  const { data: snapshot, error: snapErr } = await supabase
    .from('crawl_snapshots')
    .insert({
      submission_id: createdSub.id,
      version: 1,
      crawl_source: input.demoPage.crawlSource,
      demo_http_status: input.demoPage.httpStatus,
      repo_http_status: input.repoPage.httpStatus,
      demo_title: input.demoPage.title,
      repo_title: input.repoPage.title,
      demo_excerpt: input.demoPage.markdown.slice(0, 800),
      repo_excerpt: input.repoPage.markdown.slice(0, 800),
      clause_results: finalEval.clauseResults,
      diff_from_previous: [],
      all_required_passed: finalEval.allRequiredPassed,
      evidence_sha256: finalEval.evidenceSha256,
      canonical_payload: finalEval.canonicalPayload,
    })
    .select('*')
    .single();

  if (snapErr || !snapshot) {
    throw new Error(
      `Failed to save crawl snapshot: ${snapErr?.message ?? 'unknown'}`
    );
  }

  await supabase
    .from('submissions')
    .update({
      status: finalEval.allRequiredPassed ? 'audited_pass' : 'audited_fail',
      latest_evidence_hash: finalEval.evidenceSha256,
      updated_at: now,
    })
    .eq('id', createdSub.id);

  return {
    ...(createdSub as Submission),
    status: finalEval.allRequiredPassed ? 'audited_pass' : 'audited_fail',
    latest_evidence_hash: finalEval.evidenceSha256,
    snapshots: [snapshot as CrawlSnapshot],
    audio_briefs: [],
    disbursement: null,
  };
}

export async function getSubmissionById(
  submissionId: string
): Promise<{ submission: Submission; round: GrantRound } | null> {
  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const sub = store.submissions.find((s) => s.id === submissionId);
    if (!sub) return null;
    const round = store.rounds.find((r) => r.id === sub.round_id);
    if (!round) return null;
    return {
      submission: hydrateLocalSubmission(sub, store),
      round: hydrateLocalRound(round, store),
    };
  }

  const supabase = getSupabaseAdmin();
  const { data: sub, error } = await supabase
    .from('submissions')
    .select('*')
    .eq('id', submissionId)
    .maybeSingle();
  if (error || !sub) return null;

  const round = await getRoundByIdOrSlug(sub.round_id as string);
  if (!round) return null;
  const hydrated = round.submissions?.find((s) => s.id === submissionId);
  if (!hydrated) return null;

  return { submission: hydrated, round };
}

export async function requestSubmissionFix(
  submissionId: string,
  feedback: string
): Promise<Submission> {
  const now = new Date().toISOString();

  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const sub = store.submissions.find((s) => s.id === submissionId);
    if (!sub) throw new Error('Submission not found.');
    sub.status = 'revision_requested';
    sub.reviewer_feedback = feedback.trim();
    sub.updated_at = now;
    writeLocalStore(store);
    return hydrateLocalSubmission(sub, store);
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('submissions')
    .update({
      status: 'revision_requested',
      reviewer_feedback: feedback.trim(),
      updated_at: now,
    })
    .eq('id', submissionId);
  if (error) throw new Error(`Failed to request fix: ${error.message}`);

  const detail = await getSubmissionById(submissionId);
  if (!detail) throw new Error('Submission not found after update.');
  return detail.submission;
}

export async function addRevisionSnapshot(input: {
  submissionId: string;
  demo_url?: string;
  repo_url?: string;
  milestone_notes?: string;
  demoPage: CrawledPage;
  repoPage: CrawledPage;
  evaluation: EvaluationBundle;
}): Promise<Submission> {
  const now = new Date().toISOString();
  const nextStatus: Submission['status'] = input.evaluation.allRequiredPassed
    ? 'audited_pass'
    : 'audited_fail';

  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const sub = store.submissions.find((s) => s.id === input.submissionId);
    if (!sub) throw new Error('Submission not found.');

    const nextVersion = sub.current_version + 1;
    const snapshot: CrawlSnapshot = {
      id: crypto.randomUUID(),
      submission_id: sub.id,
      version: nextVersion,
      crawl_source: input.demoPage.crawlSource,
      demo_http_status: input.demoPage.httpStatus,
      repo_http_status: input.repoPage.httpStatus,
      demo_title: input.demoPage.title,
      repo_title: input.repoPage.title,
      demo_excerpt: input.demoPage.markdown.slice(0, 800),
      repo_excerpt: input.repoPage.markdown.slice(0, 800),
      clause_results: input.evaluation.clauseResults,
      diff_from_previous: input.evaluation.diffFromPrevious,
      all_required_passed: input.evaluation.allRequiredPassed,
      evidence_sha256: input.evaluation.evidenceSha256,
      canonical_payload: input.evaluation.canonicalPayload,
      created_at: now,
    };

    sub.demo_url = input.demo_url?.trim() || sub.demo_url;
    sub.repo_url = input.repo_url?.trim() || sub.repo_url;
    if (input.milestone_notes !== undefined) {
      sub.milestone_notes = input.milestone_notes;
    }
    sub.current_version = nextVersion;
    sub.status = nextStatus;
    sub.latest_evidence_hash = input.evaluation.evidenceSha256;
    sub.updated_at = now;

    store.snapshots.unshift(snapshot);
    writeLocalStore(store);
    return hydrateLocalSubmission(sub, store);
  }

  const existing = await getSubmissionById(input.submissionId);
  if (!existing) throw new Error('Submission not found.');
  const nextVersion = existing.submission.current_version + 1;

  const supabase = getSupabaseAdmin();
  const { error: snapErr } = await supabase.from('crawl_snapshots').insert({
    submission_id: input.submissionId,
    version: nextVersion,
    crawl_source: input.demoPage.crawlSource,
    demo_http_status: input.demoPage.httpStatus,
    repo_http_status: input.repoPage.httpStatus,
    demo_title: input.demoPage.title,
    repo_title: input.repoPage.title,
    demo_excerpt: input.demoPage.markdown.slice(0, 800),
    repo_excerpt: input.repoPage.markdown.slice(0, 800),
    clause_results: input.evaluation.clauseResults,
    diff_from_previous: input.evaluation.diffFromPrevious,
    all_required_passed: input.evaluation.allRequiredPassed,
    evidence_sha256: input.evaluation.evidenceSha256,
    canonical_payload: input.evaluation.canonicalPayload,
  });
  if (snapErr) {
    throw new Error(`Failed to store revision snapshot: ${snapErr.message}`);
  }

  const { error: updErr } = await supabase
    .from('submissions')
    .update({
      demo_url: input.demo_url?.trim() || existing.submission.demo_url,
      repo_url: input.repo_url?.trim() || existing.submission.repo_url,
      milestone_notes:
        input.milestone_notes !== undefined
          ? input.milestone_notes
          : existing.submission.milestone_notes,
      current_version: nextVersion,
      status: nextStatus,
      latest_evidence_hash: input.evaluation.evidenceSha256,
      updated_at: now,
    })
    .eq('id', input.submissionId);
  if (updErr) {
    throw new Error(`Failed to update submission revision: ${updErr.message}`);
  }

  const refreshed = await getSubmissionById(input.submissionId);
  if (!refreshed) throw new Error('Submission not found after revision.');
  return refreshed.submission;
}

export async function saveAudioBrief(input: {
  submissionId: string;
  snapshotVersion: number;
  language: 'en' | 'es';
  scriptText: string;
  audioBuffer: Buffer | null;
  durationSeconds: number;
  provider: string;
}): Promise<AudioBrief> {
  const now = new Date().toISOString();
  const storagePath = `${input.submissionId}/v${input.snapshotVersion}-${input.language}.mp3`;

  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    let audioUrl: string | null = null;
    if (input.audioBuffer && input.audioBuffer.length > 0) {
      audioUrl = `data:audio/mpeg;base64,${input.audioBuffer.toString('base64')}`;
    }

    const existingIdx = store.audioBriefs.findIndex(
      (b) =>
        b.submission_id === input.submissionId &&
        b.snapshot_version === input.snapshotVersion &&
        b.language === input.language
    );

    const record: AudioBrief = {
      id:
        existingIdx >= 0
          ? store.audioBriefs[existingIdx].id
          : crypto.randomUUID(),
      submission_id: input.submissionId,
      snapshot_version: input.snapshotVersion,
      language: input.language,
      script_text: input.scriptText,
      audio_url: audioUrl,
      storage_path: audioUrl ? storagePath : null,
      duration_seconds: input.durationSeconds,
      provider: input.provider,
      created_at: now,
    };

    if (existingIdx >= 0) {
      store.audioBriefs[existingIdx] = record;
    } else {
      store.audioBriefs.unshift(record);
    }
    writeLocalStore(store);
    return record;
  }

  const supabase = getSupabaseAdmin();
  let audioUrl: string | null = null;
  let finalStoragePath: string | null = null;

  if (input.audioBuffer && input.audioBuffer.length > 0) {
    const { error: uploadErr } = await supabase.storage
      .from('audio-briefs')
      .upload(storagePath, input.audioBuffer, {
        contentType: 'audio/mpeg',
        upsert: true,
      });

    if (!uploadErr) {
      const { data: pub } = supabase.storage
        .from('audio-briefs')
        .getPublicUrl(storagePath);
      audioUrl = pub.publicUrl;
      finalStoragePath = storagePath;
    } else {
      // Fallback to inline audio data URI if storage bucket policies reject upload.
      audioUrl = `data:audio/mpeg;base64,${input.audioBuffer.toString('base64')}`;
    }
  }

  const { data, error } = await supabase
    .from('audio_briefs')
    .upsert(
      {
        submission_id: input.submissionId,
        snapshot_version: input.snapshotVersion,
        language: input.language,
        script_text: input.scriptText,
        audio_url: audioUrl,
        storage_path: finalStoragePath,
        duration_seconds: input.durationSeconds,
        provider: input.provider,
      },
      { onConflict: 'submission_id,snapshot_version,language' }
    )
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to persist audio brief: ${error?.message ?? 'unknown'}`);
  }
  return data as AudioBrief;
}

export async function recordDisbursement(input: {
  roundId: string;
  submissionId: string;
  snapshotVersion: number;
  recipientWallet: string;
  amountSol: number;
  evidenceSha256: string;
  solanaTxSignature: string;
  solanaCluster: 'devnet' | 'mainnet-beta';
  attestationMemo: string;
  disbursedBy: string;
  receiptCode?: string;
}): Promise<{
  disbursement: Disbursement;
  submission: Submission;
  round: GrantRound;
}> {
  const now = new Date().toISOString();
  const receiptCode = input.receiptCode || makeReceiptCode();

  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const round = store.rounds.find((r) => r.id === input.roundId);
    const sub = store.submissions.find((s) => s.id === input.submissionId);
    if (!round || !sub) {
      throw new Error('Round or submission not found for disbursement.');
    }
    if (store.disbursements.some((d) => d.submission_id === input.submissionId)) {
      throw new Error('This submission has already been disbursed.');
    }

    const disbursement: Disbursement = {
      id: crypto.randomUUID(),
      receipt_code: receiptCode,
      round_id: input.roundId,
      submission_id: input.submissionId,
      snapshot_version: input.snapshotVersion,
      recipient_wallet: input.recipientWallet,
      amount_sol: input.amountSol,
      evidence_sha256: input.evidenceSha256,
      solana_tx_signature: input.solanaTxSignature,
      solana_cluster: input.solanaCluster,
      attestation_memo: input.attestationMemo,
      disbursed_by: input.disbursedBy,
      created_at: now,
    };

    sub.status = 'disbursed';
    sub.updated_at = now;
    round.disbursed_sol = Number(
      (Number(round.disbursed_sol) + Number(input.amountSol)).toFixed(9)
    );
    round.updated_at = now;
    store.disbursements.unshift(disbursement);
    writeLocalStore(store);

    return {
      disbursement,
      submission: hydrateLocalSubmission(sub, store),
      round: hydrateLocalRound(round, store),
    };
  }

  const supabase = getSupabaseAdmin();
  const { data: disb, error: disbErr } = await supabase
    .from('disbursements')
    .insert({
      receipt_code: receiptCode,
      round_id: input.roundId,
      submission_id: input.submissionId,
      snapshot_version: input.snapshotVersion,
      recipient_wallet: input.recipientWallet,
      amount_sol: input.amountSol,
      evidence_sha256: input.evidenceSha256,
      solana_tx_signature: input.solanaTxSignature,
      solana_cluster: input.solanaCluster,
      attestation_memo: input.attestationMemo,
      disbursed_by: input.disbursedBy,
    })
    .select('*')
    .single();

  if (disbErr || !disb) {
    throw new Error(
      `Failed to record disbursement: ${disbErr?.message ?? 'unknown'}`
    );
  }

  const { data: roundRow } = await supabase
    .from('rounds')
    .select('disbursed_sol')
    .eq('id', input.roundId)
    .single();

  const nextDisbursed = Number(
    (Number(roundRow?.disbursed_sol ?? 0) + Number(input.amountSol)).toFixed(9)
  );

  await Promise.all([
    supabase
      .from('submissions')
      .update({ status: 'disbursed', updated_at: now })
      .eq('id', input.submissionId),
    supabase
      .from('rounds')
      .update({ disbursed_sol: nextDisbursed, updated_at: now })
      .eq('id', input.roundId),
  ]);

  const refreshed = await getSubmissionById(input.submissionId);
  if (!refreshed) throw new Error('Submission not found after disbursement.');

  return {
    disbursement: {
      ...(disb as Disbursement),
      amount_sol: Number(disb.amount_sol),
    },
    submission: refreshed.submission,
    round: refreshed.round,
  };
}

export async function listLedgerDisbursements(filters?: {
  roundId?: string;
  search?: string;
  cluster?: string;
}): Promise<LedgerEntry[]> {
  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const roundMap = new Map(store.rounds.map((r) => [r.id, r]));
    const subMap = new Map(store.submissions.map((s) => [s.id, s]));

    let rows: LedgerEntry[] = store.disbursements.map((d) => {
      const round = roundMap.get(d.round_id);
      const sub = subMap.get(d.submission_id);
      return {
        ...d,
        round_title: round?.title ?? 'Unknown Round',
        round_slug: round?.slug ?? d.round_id,
        project_name: sub?.project_name ?? 'Unknown Project',
        builder_name: sub?.builder_name ?? 'Unknown Builder',
        demo_url: sub?.demo_url ?? '',
        repo_url: sub?.repo_url ?? '',
      };
    });

    if (filters?.roundId) {
      rows = rows.filter(
        (r) => r.round_id === filters.roundId || r.round_slug === filters.roundId
      );
    }
    if (filters?.cluster) {
      rows = rows.filter((r) => r.solana_cluster === filters.cluster);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.receipt_code.toLowerCase().includes(q) ||
          r.project_name.toLowerCase().includes(q) ||
          r.builder_name.toLowerCase().includes(q) ||
          r.recipient_wallet.toLowerCase().includes(q) ||
          r.solana_tx_signature.toLowerCase().includes(q) ||
          r.evidence_sha256.toLowerCase().includes(q)
      );
    }
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('disbursements')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (filters?.roundId) {
    query = query.eq('round_id', filters.roundId);
  }
  if (filters?.cluster) {
    query = query.eq('solana_cluster', filters.cluster);
  }

  const { data: disbRows, error } = await query;
  if (error) throw new Error(`Failed to fetch ledger: ${error.message}`);
  const list = (disbRows ?? []) as Disbursement[];
  if (list.length === 0) return [];

  const roundIds = [...new Set(list.map((d) => d.round_id))];
  const subIds = [...new Set(list.map((d) => d.submission_id))];

  const [{ data: rounds }, { data: subs }] = await Promise.all([
    supabase.from('rounds').select('id, title, slug').in('id', roundIds),
    supabase
      .from('submissions')
      .select('id, project_name, builder_name, demo_url, repo_url')
      .in('id', subIds),
  ]);

  const roundMap = new Map(
    (rounds ?? []).map((r) => [r.id as string, r as { title: string; slug: string }])
  );
  const subMap = new Map(
    (subs ?? []).map((s) => [
      s.id as string,
      s as {
        project_name: string;
        builder_name: string;
        demo_url: string;
        repo_url: string;
      },
    ])
  );

  let entries: LedgerEntry[] = list.map((d) => {
    const r = roundMap.get(d.round_id);
    const s = subMap.get(d.submission_id);
    return {
      ...d,
      amount_sol: Number(d.amount_sol),
      round_title: r?.title ?? 'Unknown Round',
      round_slug: r?.slug ?? d.round_id,
      project_name: s?.project_name ?? 'Unknown Project',
      builder_name: s?.builder_name ?? 'Unknown Builder',
      demo_url: s?.demo_url ?? '',
      repo_url: s?.repo_url ?? '',
    };
  });

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    entries = entries.filter(
      (r) =>
        r.receipt_code.toLowerCase().includes(q) ||
        r.project_name.toLowerCase().includes(q) ||
        r.builder_name.toLowerCase().includes(q) ||
        r.recipient_wallet.toLowerCase().includes(q) ||
        r.solana_tx_signature.toLowerCase().includes(q) ||
        r.evidence_sha256.toLowerCase().includes(q)
    );
  }

  return entries;
}

export async function getReceiptByIdOrCode(
  idOrCode: string
): Promise<ReceiptDetail | null> {
  if (getStorageMode() === 'local_file') {
    const store = readLocalStore();
    const disb = store.disbursements.find(
      (d) => d.id === idOrCode || d.receipt_code === idOrCode
    );
    if (!disb) return null;
    const round = store.rounds.find((r) => r.id === disb.round_id);
    const sub = store.submissions.find((s) => s.id === disb.submission_id);
    const snap =
      store.snapshots.find(
        (s) =>
          s.submission_id === disb.submission_id &&
          s.version === disb.snapshot_version
      ) ??
      store.snapshots.find((s) => s.submission_id === disb.submission_id);
    if (!round || !sub || !snap) return null;

    const audioBriefs = store.audioBriefs.filter(
      (b) =>
        b.submission_id === disb.submission_id &&
        b.snapshot_version === disb.snapshot_version
    );

    return {
      disbursement: disb,
      round: hydrateLocalRound(round, store),
      submission: hydrateLocalSubmission(sub, store),
      snapshot: snap,
      audioBriefs,
    };
  }

  const supabase = getSupabaseAdmin();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      idOrCode
    );
  const { data: disb, error } = isUuid
    ? await supabase
        .from('disbursements')
        .select('*')
        .eq('id', idOrCode)
        .maybeSingle()
    : await supabase
        .from('disbursements')
        .select('*')
        .eq('receipt_code', idOrCode)
        .maybeSingle();

  if (error || !disb) return null;

  const detail = await getSubmissionById(disb.submission_id as string);
  if (!detail) return null;

  const snap =
    detail.submission.snapshots?.find(
      (s) => s.version === disb.snapshot_version
    ) ?? detail.submission.snapshots?.[0];
  if (!snap) return null;

  const audioBriefs = (detail.submission.audio_briefs ?? []).filter(
    (b) => b.snapshot_version === disb.snapshot_version
  );

  return {
    disbursement: {
      ...(disb as Disbursement),
      amount_sol: Number(disb.amount_sol),
    },
    round: detail.round,
    submission: detail.submission,
    snapshot: snap,
    audioBriefs,
  };
}
