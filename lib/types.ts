export type ClauseTarget = 'demo_url' | 'repo_url' | 'either';

export type ClauseRuleType =
  | 'http_live'
  | 'contains_any'
  | 'contains_all'
  | 'has_license'
  | 'solana_reference'
  | 'min_words';

export interface RubricClause {
  id: string;
  round_id?: string;
  sort_order: number;
  title: string;
  target: ClauseTarget;
  rule_type: ClauseRuleType;
  rule_config: {
    terms?: string[];
    min_words?: number;
  };
  required: boolean;
}

export interface CrawledPage {
  url: string;
  ok: boolean;
  httpStatus: number | null;
  title: string;
  markdown: string;
  links: string[];
  crawlSource: 'firecrawl' | 'direct_fallback';
  error?: string;
}

export interface ClauseEvaluation {
  clause_id: string;
  title: string;
  target: ClauseTarget;
  rule_type: ClauseRuleType;
  required: boolean;
  passed: boolean;
  quote: string;
  reason: string;
}

export interface ClauseDiffItem {
  clause_id: string;
  title: string;
  previous_passed: boolean | null;
  current_passed: boolean;
  change: 'fixed' | 'regressed' | 'unchanged_pass' | 'unchanged_fail' | 'new';
  previous_quote: string | null;
  current_quote: string;
}

export interface CrawlSnapshot {
  id: string;
  submission_id: string;
  version: number;
  crawl_source: 'firecrawl' | 'direct_fallback';
  demo_http_status: number | null;
  repo_http_status: number | null;
  demo_title: string | null;
  repo_title: string | null;
  demo_excerpt: string | null;
  repo_excerpt: string | null;
  clause_results: ClauseEvaluation[];
  diff_from_previous: ClauseDiffItem[];
  all_required_passed: boolean;
  evidence_sha256: string;
  canonical_payload: Record<string, unknown>;
  created_at: string;
}

export interface AudioBrief {
  id: string;
  submission_id: string;
  snapshot_version: number;
  language: 'en' | 'es';
  script_text: string;
  audio_url: string | null;
  storage_path: string | null;
  duration_seconds: number | null;
  provider: string;
  created_at: string;
}

export interface Disbursement {
  id: string;
  receipt_code: string;
  round_id: string;
  submission_id: string;
  snapshot_version: number;
  recipient_wallet: string;
  amount_sol: number;
  evidence_sha256: string;
  solana_tx_signature: string;
  solana_cluster: 'devnet' | 'mainnet-beta';
  attestation_memo: string;
  disbursed_by: string;
  created_at: string;
}

export type SubmissionStatus =
  | 'pending_audit'
  | 'audited_pass'
  | 'audited_fail'
  | 'revision_requested'
  | 'disbursed';

export interface Submission {
  id: string;
  round_id: string;
  project_name: string;
  builder_name: string;
  builder_email: string | null;
  builder_wallet: string;
  wallet_provider: 'pollar' | 'phantom' | 'solflare' | 'backpack' | 'manual';
  demo_url: string;
  repo_url: string;
  milestone_notes: string;
  status: SubmissionStatus;
  reviewer_feedback: string | null;
  current_version: number;
  latest_evidence_hash: string | null;
  created_at: string;
  updated_at: string;
  snapshots?: CrawlSnapshot[];
  audio_briefs?: AudioBrief[];
  disbursement?: Disbursement | null;
}

export interface GrantRound {
  id: string;
  slug: string;
  title: string;
  description: string;
  organizer_wallet: string;
  vault_address: string;
  funding_tx_signature: string | null;
  total_budget_sol: number;
  disbursed_sol: number;
  tranche_amount_sol: number;
  status: 'open' | 'paused' | 'closed';
  created_at: string;
  updated_at: string;
  clauses: RubricClause[];
  submissions?: Submission[];
  is_sample?: boolean;
}
