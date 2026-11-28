import {
  CheckCircle,
  Clock,
  SealCheck,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react/dist/ssr';
import type { SubmissionStatus } from '@/lib/types';

export function SubmissionStatusPill({ status }: { status: SubmissionStatus }) {
  if (status === 'disbursed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[12px] font-medium bg-[var(--accent-crimson-tint)] text-[var(--accent-crimson)] border border-[#E5BAC3] whitespace-nowrap">
        <SealCheck size={14} weight="bold" aria-hidden={true} />
        <span>Sealed &amp; Paid</span>
      </span>
    );
  }
  if (status === 'audited_pass') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[12px] font-medium bg-[var(--status-pass-bg)] text-[var(--status-pass)] border border-[#B5DFD0] whitespace-nowrap">
        <CheckCircle size={14} weight="bold" aria-hidden={true} />
        <span>All Checks Pass</span>
      </span>
    );
  }
  if (status === 'revision_requested') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[12px] font-medium bg-[var(--status-revision-bg)] text-[var(--status-revision)] border border-[#EBD2AA] whitespace-nowrap">
        <WarningCircle size={14} weight="bold" aria-hidden={true} />
        <span>Revision Requested</span>
      </span>
    );
  }
  if (status === 'audited_fail') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[12px] font-medium bg-[var(--status-fail-bg)] text-[var(--status-fail)] border border-[#E5BAC3] whitespace-nowrap">
        <XCircle size={14} weight="bold" aria-hidden={true} />
        <span>Failed Clauses</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[12px] font-medium bg-[var(--surface-recessed)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] whitespace-nowrap">
      <Clock size={14} weight="bold" aria-hidden={true} />
      <span>Pending Audit</span>
    </span>
  );
}
