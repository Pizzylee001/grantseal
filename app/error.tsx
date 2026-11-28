'use client';

import React from 'react';
import Link from 'next/link';
import { WarningCircle } from '@phosphor-icons/react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section
      role="alert"
      className="chrome-plate-active p-8 flex flex-col items-start gap-4 max-w-xl"
    >
      <div className="inline-flex items-center gap-2 text-[var(--status-fail)] font-semibold text-[14px]">
        <WarningCircle size={20} weight="fill" aria-hidden={true} />
        <span>Something interrupted this workspace view</span>
      </div>
      <h1 className="text-[24px] font-bold text-[var(--ink-primary)]">
        Unable to load GrantSeal data
      </h1>
      <p className="text-[14px] text-[var(--ink-secondary)]">
        {error.message || 'Check your environment variables or network connection and retry.'}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="stamp-btn min-h-11 px-4 text-[14px] font-semibold cursor-pointer"
        >
          Retry View
        </button>
        <Link
          href="/"
          className="steel-btn min-h-11 px-4 text-[14px] font-medium inline-flex items-center"
        >
          Return to Overview
        </Link>
      </div>
    </section>
  );
}
