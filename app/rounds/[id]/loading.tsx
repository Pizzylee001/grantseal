import { Skeleton } from '@/components/ui/skeleton';

export default function RoundTriageLoading() {
  return (
    <div className="flex flex-col gap-6" aria-label="Loading round triage desk">
      <div className="chrome-plate p-5 flex flex-col gap-4">
        <Skeleton className="h-5 w-40 bg-[var(--surface-recessed)]" />
        <Skeleton className="h-9 w-96 max-w-full bg-[var(--surface-recessed)]" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <Skeleton className="h-14 w-full bg-[var(--surface-recessed)]" />
          <Skeleton className="h-14 w-full bg-[var(--surface-recessed)]" />
          <Skeleton className="h-14 w-full bg-[var(--surface-recessed)]" />
          <Skeleton className="h-14 w-full bg-[var(--surface-recessed)]" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Skeleton className="lg:col-span-7 h-[420px] rounded-[4px] bg-[var(--surface-recessed)]" />
        <div className="lg:col-span-5 flex flex-col gap-5">
          <Skeleton className="h-56 rounded-[4px] bg-[var(--surface-recessed)]" />
          <Skeleton className="h-64 rounded-[4px] bg-[var(--surface-recessed)]" />
        </div>
      </div>
    </div>
  );
}
