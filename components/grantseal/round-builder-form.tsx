'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowSquareOut,
  Plus,
  SpinnerGap,
  Trash,
  Wallet,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useGrantSealWallet } from '@/components/providers/pollar-provider';
import type { ClauseRuleType, ClauseTarget } from '@/lib/types';

interface ClauseDraft {
  uid: string;
  title: string;
  target: ClauseTarget;
  rule_type: ClauseRuleType;
  termsText: string;
  minWords: number;
  required: boolean;
}

const DEFAULT_CLAUSES: ClauseDraft[] = [
  {
    uid: 'c1',
    title: 'Live Demo Reachable',
    target: 'demo_url',
    rule_type: 'http_live',
    termsText: '',
    minWords: 60,
    required: true,
  },
  {
    uid: 'c2',
    title: 'Solana Devnet Reference',
    target: 'either',
    rule_type: 'solana_reference',
    termsText: '',
    minWords: 60,
    required: true,
  },
  {
    uid: 'c3',
    title: 'Open-Source License',
    target: 'repo_url',
    rule_type: 'has_license',
    termsText: '',
    minWords: 60,
    required: true,
  },
];

export function RoundBuilderForm() {
  const router = useRouter();
  const wallet = useGrantSealWallet();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizerWallet, setOrganizerWallet] = useState(
    wallet.address || '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'
  );
  const [vaultAddress, setVaultAddress] = useState(
    wallet.address || '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'
  );
  const [totalBudgetSol, setTotalBudgetSol] = useState('2.0');
  const [trancheAmountSol, setTrancheAmountSol] = useState('0.25');
  const [clauses, setClauses] = useState<ClauseDraft[]>(DEFAULT_CLAUSES);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const budgetNum = Number(totalBudgetSol) || 0;
  const trancheNum = Number(trancheAmountSol) || 0;
  const maxTranches =
    budgetNum > 0 && trancheNum > 0 ? Math.floor(budgetNum / trancheNum) : 0;

  function useConnectedWallet() {
    if (!wallet.address) {
      wallet.openConnect();
      return;
    }
    setOrganizerWallet(wallet.address);
    setVaultAddress(wallet.address);
    toast.success('Populated organizer and vault addresses from connected wallet.');
  }

  function addClause() {
    setClauses((prev) => [
      ...prev,
      {
        uid: `c-${Date.now()}`,
        title: 'Custom Keyword Check',
        target: 'either',
        rule_type: 'contains_any',
        termsText: 'devnet, demo',
        minWords: 60,
        required: true,
      },
    ]);
  }

  function removeClause(uid: string) {
    if (clauses.length <= 1) {
      toast.error('A round needs at least one verifiable rubric clause.');
      return;
    }
    setClauses((prev) => prev.filter((c) => c.uid !== uid));
  }

  function updateClause(uid: string, patch: Partial<ClauseDraft>) {
    setClauses((prev) =>
      prev.map((c) => (c.uid === uid ? { ...c, ...patch } : c))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 3) {
      setFormError('Enter a round title (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Describe the milestone criteria (at least 10 characters).');
      return;
    }
    if (budgetNum <= 0 || trancheNum <= 0) {
      setFormError('Budget and tranche SOL values must both be greater than 0.');
      return;
    }
    if (trancheNum > budgetNum) {
      setFormError('Tranche payout cannot exceed the total round budget.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        organizer_wallet: organizerWallet.trim(),
        vault_address: vaultAddress.trim(),
        total_budget_sol: budgetNum,
        tranche_amount_sol: trancheNum,
        clauses: clauses.map((c) => ({
          title: c.title.trim(),
          target: c.target,
          rule_type: c.rule_type,
          required: c.required,
          rule_config:
            c.rule_type === 'contains_any' || c.rule_type === 'contains_all'
              ? {
                  terms: c.termsText
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                }
              : c.rule_type === 'min_words'
                ? { min_words: Number(c.minWords) || 60 }
                : {},
        })),
      };

      const res = await fetch('/api/rounds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        round?: { slug: string; title: string };
        error?: string;
      };
      if (!res.ok || !data.round) {
        throw new Error(data.error || 'Could not create grant round.');
      }

      toast.success(`Launched ${data.round.title}.`);
      router.push(`/rounds/${data.round.slug}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save grant round.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-plate-register">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-[28px] sm:text-[34px] font-bold text-[var(--ink-primary)]">
          Launch Grant Round &amp; Verifiable Rubric
        </h1>
        <p className="text-[15px] text-[var(--ink-secondary)] max-w-[66ch]">
          Define the machine-verifiable clauses Firecrawl will check on every builder demo and GitHub repo, then bind your Solana Devnet payout budget.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 chrome-plate-active p-5 sm:p-6 flex flex-col gap-6"
          noValidate
        >
          <FieldGroup className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="round-title">Round Name</FieldLabel>
              <Input
                id="round-title"
                name="title"
                autoComplete="off"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Superteam Campus Spring Micro-Grants…"
                className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11"
                required
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="round-description">
                Scope &amp; Milestone Expectations
              </FieldLabel>
              <Textarea
                id="round-description"
                name="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Deployed Solana Devnet web demos with open-source code and reproducible setup notes…"
                className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px]"
                required
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="total-budget">
                  Total Round Budget (SOL)
                </FieldLabel>
                <Input
                  id="total-budget"
                  name="total_budget_sol"
                  type="number"
                  inputMode="decimal"
                  step="0.05"
                  min="0.05"
                  value={totalBudgetSol}
                  onChange={(e) => setTotalBudgetSol(e.target.value)}
                  className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data"
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tranche-amount">
                  Payout per Approved Submission (SOL)
                </FieldLabel>
                <Input
                  id="tranche-amount"
                  name="tranche_amount_sol"
                  type="number"
                  inputMode="decimal"
                  step="0.05"
                  min="0.01"
                  value={trancheAmountSol}
                  onChange={(e) => setTrancheAmountSol(e.target.value)}
                  className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data"
                  required
                />
              </Field>
            </div>

            <div className="flex flex-col gap-3 pt-2 border-t border-[var(--border-hairline)]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[14px] font-semibold text-[var(--ink-primary)]">
                  Solana Devnet Treasury Addresses
                </span>
                <button
                  type="button"
                  onClick={useConnectedWallet}
                  className="steel-btn min-h-9 px-3 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Wallet size={14} aria-hidden={true} />
                  <span>
                    {wallet.address
                      ? 'Use Connected Wallet'
                      : 'Connect Pollar / Phantom'}
                  </span>
                </button>
              </div>

              <Field>
                <FieldLabel htmlFor="organizer-wallet">
                  Organizer Signer Wallet
                </FieldLabel>
                <Input
                  id="organizer-wallet"
                  name="organizer_wallet"
                  spellCheck={false}
                  autoComplete="off"
                  value={organizerWallet}
                  onChange={(e) => setOrganizerWallet(e.target.value)}
                  placeholder="Solana base58 public key…"
                  className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data text-[13px]"
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="vault-address">
                  Devnet Vault / Treasury Address
                </FieldLabel>
                <Input
                  id="vault-address"
                  name="vault_address"
                  spellCheck={false}
                  autoComplete="off"
                  value={vaultAddress}
                  onChange={(e) => setVaultAddress(e.target.value)}
                  placeholder="Solana Devnet vault public key…"
                  className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-11 tabular-data text-[13px]"
                  required
                />
                <FieldDescription>
                  GrantSeal reads live Devnet SOL balance for this address on the Triage Desk.
                </FieldDescription>
              </Field>
            </div>
          </FieldGroup>

          {/* Verifiable Rubric Clauses Composer */}
          <div className="flex flex-col gap-3 pt-4 border-t border-[var(--border-hairline)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold text-[var(--ink-primary)]">
                  Machine-Verifiable Rubric Clauses
                </h2>
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Every required clause must pass on the crawled live site or repo before disbursement unlocks.
                </p>
              </div>
              <button
                type="button"
                onClick={addClause}
                className="steel-btn min-h-10 px-3 text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus size={15} aria-hidden={true} />
                <span>Add Clause</span>
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {clauses.map((clause, index) => (
                <div
                  key={clause.uid}
                  className="recessed-well p-3.5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold tabular-data text-[var(--ink-secondary)]">
                      CLAUSE {index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeClause(clause.uid)}
                      aria-label={`Remove clause ${index + 1}`}
                      className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-[4px] text-[var(--ink-secondary)] hover:text-[var(--status-fail)] hover:bg-[var(--surface)] cursor-pointer"
                    >
                      <Trash size={15} aria-hidden={true} />
                    </button>
                  </div>

                  <div className="flex flex-col gap-3">
                    <Field>
                      <FieldLabel htmlFor={`title-${clause.uid}`}>Label</FieldLabel>
                      <Input
                        id={`title-${clause.uid}`}
                        value={clause.title}
                        onChange={(e) =>
                          updateClause(clause.uid, { title: e.target.value })
                        }
                        className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-10 text-[13px]"
                      />
                    </Field>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field>
                        <FieldLabel htmlFor={`target-${clause.uid}`}>Source URL</FieldLabel>
                        <Select
                          value={clause.target}
                          onValueChange={(v) =>
                            updateClause(clause.uid, { target: v as ClauseTarget })
                          }
                        >
                          <SelectTrigger
                            id={`target-${clause.uid}`}
                            className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-10 text-[13px]"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="demo_url">Live Demo URL</SelectItem>
                              <SelectItem value="repo_url">GitHub Repo URL</SelectItem>
                              <SelectItem value="either">Demo or Repo</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>

                      <Field>
                        <FieldLabel htmlFor={`rule-${clause.uid}`}>Verification Rule</FieldLabel>
                        <Select
                          value={clause.rule_type}
                          onValueChange={(v) =>
                            updateClause(clause.uid, {
                              rule_type: v as ClauseRuleType,
                            })
                          }
                        >
                          <SelectTrigger
                            id={`rule-${clause.uid}`}
                            className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-10 text-[13px]"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="http_live">HTTP 200 Live</SelectItem>
                              <SelectItem value="solana_reference">Solana Reference</SelectItem>
                              <SelectItem value="has_license">Open-Source License</SelectItem>
                              <SelectItem value="contains_any">Contains Any Term</SelectItem>
                              <SelectItem value="contains_all">Contains All Terms</SelectItem>
                              <SelectItem value="min_words">Minimum Word Count</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                    </div>
                  </div>

                  {clause.rule_type === 'contains_any' ||
                  clause.rule_type === 'contains_all' ? (
                    <Field>
                      <FieldLabel htmlFor={`terms-${clause.uid}`}>
                        Comma-separated keywords
                      </FieldLabel>
                      <Input
                        id={`terms-${clause.uid}`}
                        value={clause.termsText}
                        onChange={(e) =>
                          updateClause(clause.uid, { termsText: e.target.value })
                        }
                        placeholder="devnet, anchor, explorer.solana.com…"
                        className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-10 text-[13px]"
                      />
                    </Field>
                  ) : null}

                  {clause.rule_type === 'min_words' ? (
                    <Field>
                      <FieldLabel htmlFor={`words-${clause.uid}`}>
                        Minimum readable words
                      </FieldLabel>
                      <Input
                        id={`words-${clause.uid}`}
                        type="number"
                        min={10}
                        max={2000}
                        value={clause.minWords}
                        onChange={(e) =>
                          updateClause(clause.uid, {
                            minWords: Number(e.target.value) || 60,
                          })
                        }
                        className="bg-[var(--surface)] border-[var(--border-strong)] rounded-[4px] min-h-10 text-[13px] tabular-data"
                      />
                    </Field>
                  ) : null}

                  <label className="inline-flex items-center gap-2 text-[12px] text-[var(--ink-primary)] cursor-pointer select-none min-h-8">
                    <input
                      type="checkbox"
                      checked={clause.required}
                      onChange={(e) =>
                        updateClause(clause.uid, { required: e.target.checked })
                      }
                      className="size-4 accent-[var(--accent-crimson)]"
                    />
                    <span>Required to unlock Solana disbursement</span>
                  </label>
                </div>
              ))}
            </div>
          </div>

          {formError ? (
            <FieldError role="alert" className="text-[13px]">
              {formError}
            </FieldError>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="stamp-btn min-h-12 px-5 text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <SpinnerGap size={18} className="animate-spin" aria-hidden={true} />
              ) : null}
              <span>
                {submitting ? 'Creating Round…' : 'Publish Round & Open Triage Desk'}
              </span>
            </button>
          </div>
        </form>

        {/* Right 5 Columns: Live Round Specification Preview */}
        <aside className="lg:col-span-5 flex flex-col gap-5">
          <section className="chrome-plate p-5 flex flex-col gap-4">
            <h2 className="text-[18px] font-bold text-[var(--ink-primary)]">
              Vault &amp; Rubric Specification
            </h2>
            <dl className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="recessed-well p-3">
                <dt className="text-[11px] text-[var(--ink-secondary)]">Scheduled Tranches</dt>
                <dd className="text-[20px] font-bold text-[var(--ink-primary)] tabular-data">
                  {maxTranches}
                </dd>
              </div>
              <div className="recessed-well p-3">
                <dt className="text-[11px] text-[var(--ink-secondary)]">Required Checks</dt>
                <dd className="text-[20px] font-bold text-[var(--ink-primary)] tabular-data">
                  {clauses.filter((c) => c.required).length} / {clauses.length}
                </dd>
              </div>
            </dl>

            <div className="border-t border-[var(--border-hairline)] pt-3 flex flex-col gap-2 text-[13px] text-[var(--ink-secondary)]">
              <p>
                Need test SOL for your Devnet vault? Fund your organizer wallet on the official Solana Devnet faucet before sealing payouts.
              </p>
              <a
                href="https://faucet.solana.com"
                target="_blank"
                rel="noopener noreferrer"
                className="steel-btn min-h-10 px-3 text-[12px] font-medium inline-flex items-center justify-center gap-1.5 self-start"
              >
                <span>Open Solana Devnet Faucet</span>
                <ArrowSquareOut size={14} aria-hidden={true} />
              </a>
            </div>
          </section>

          <section className="rounded-[4px] bg-[var(--carbon-stage)] text-[var(--ink-inverse)] border border-[#2A3142] p-5 flex flex-col gap-2.5">
            <h3 className="text-[15px] font-bold">On-Chain Attestation Format</h3>
            <p className="text-[13px] text-[#C5CCD8]">
              Every payout attaches an atomic SPL Memo instruction carrying the canonical SHA-256 hash of the verified Firecrawl evidence snapshot, paired with our Anchor PDA escrow crate in <code className="tabular-data text-[#FAFBFD]">programs/grantseal</code>.
            </p>
            <code className="rounded-[2px] bg-[#0E1118] border border-[#283044] p-2.5 text-[11px] tabular-data text-[#E4E8F0] break-all">
              GRANTSEAL:v1|receipt=GS-2026-…|v=2|sha256=&lt;64-hex-digest&gt;
            </code>
          </section>
        </aside>
      </div>
    </div>
  );
}
