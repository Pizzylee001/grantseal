'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Compass,
  FolderPlus,
  List,
  Receipt,
  SealCheck,
  SignOut,
  Wallet,
} from '@phosphor-icons/react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useGrantSealWallet } from '@/components/providers/pollar-provider';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  match: (pathname: string) => boolean;
  icon: React.ComponentType<{ size?: number; weight?: 'regular' | 'bold' | 'fill'; 'aria-hidden'?: boolean }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Overview',
    href: '/',
    match: (p) => p === '/',
    icon: Compass,
  },
  {
    label: 'Triage Desk',
    href: '/rounds/dev3pack-builder-tranche-01',
    match: (p) => p.startsWith('/rounds/') && p !== '/rounds/new',
    icon: SealCheck,
  },
  {
    label: 'New Round',
    href: '/rounds/new',
    match: (p) => p === '/rounds/new',
    icon: FolderPlus,
  },
  {
    label: 'Public Ledger',
    href: '/ledger',
    match: (p) => p.startsWith('/ledger') || p.startsWith('/receipts'),
    icon: Receipt,
  },
];

function shortAddress(addr: string): string {
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

function BrandLockup() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 text-[var(--ink-primary)] no-underline group min-h-11"
    >
      <span className="inline-flex size-8 items-center justify-center rounded-[4px] bg-[var(--carbon-stage)] text-[var(--ink-inverse)] border border-[#2C3344] shrink-0">
        <SealCheck size={18} weight="bold" aria-hidden={true} />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className="text-[17px] font-bold tracking-[-0.03em]"
          style={{ fontFamily: 'var(--font-display)' }}
          translate="no"
        >
          GrantSeal
        </span>
        <span className="text-[11px] text-[var(--ink-secondary)] tabular-data mt-0.5">
          Solana Devnet Desk
        </span>
      </span>
    </Link>
  );
}

function SpineNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const active = item.match(pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2.5 min-h-11 px-3 rounded-[4px] text-[14px] font-medium transition-colors duration-150',
              active
                ? 'bg-[var(--surface)] text-[var(--ink-primary)] border border-[var(--ink-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                : 'text-[var(--ink-secondary)] border border-transparent hover:bg-[var(--surface-recessed)] hover:text-[var(--ink-primary)]'
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full shrink-0',
                active ? 'bg-[var(--accent-crimson)]' : 'bg-transparent'
              )}
              aria-hidden="true"
            />
            <Icon
              size={17}
              weight={active ? 'bold' : 'regular'}
              aria-hidden={true}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function DockedWalletControl() {
  const wallet = useGrantSealWallet();
  const cluster =
    process.env.NEXT_PUBLIC_SOLANA_CLUSTER === 'mainnet-beta'
      ? 'Mainnet'
      : 'Solana Devnet';

  return (
    <div className="flex flex-col gap-2.5 border-t border-[var(--border-hairline)] pt-4">
      <div className="flex flex-col gap-0.5 text-[12px] text-[var(--ink-secondary)]">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span
            className="size-2 rounded-full bg-[var(--status-pass)] shrink-0"
            aria-hidden="true"
          />
          <span className="tabular-data font-medium text-[var(--ink-primary)]">
            {cluster}
          </span>
        </span>
        <span className="tabular-data text-[11px] pl-3.5 whitespace-nowrap">
          {wallet.pollarConfigured ? 'Pollar Wallets Live' : 'Phantom / Direct Mode'}
        </span>
      </div>

      {wallet.connected && wallet.address ? (
        <div className="chrome-plate p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[12px] font-medium text-[var(--ink-primary)] tabular-data truncate">
              {shortAddress(wallet.address)}
            </span>
            <span className="text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[var(--status-pass-bg)] text-[var(--status-pass)] font-medium uppercase">
              {wallet.providerLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={wallet.disconnect}
            className="steel-btn min-h-9 px-2.5 text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <SignOut size={14} aria-hidden={true} />
            <span>Disconnect</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={wallet.openConnect}
          className="steel-btn min-h-11 px-3 text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Wallet size={16} aria-hidden={true} />
          <span>{wallet.pollarConfigured ? 'Sign in with Pollar' : 'Connect Wallet'}</span>
        </button>
      )}
    </div>
  );
}

function StaticNavFallback() {
  return (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-2.5 min-h-11 px-3 rounded-[4px] text-[14px] font-medium text-[var(--ink-secondary)] border border-transparent"
          >
            <span className="size-1.5 rounded-full shrink-0 bg-transparent" aria-hidden="true" />
            <Icon size={17} weight="regular" aria-hidden={true} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--carbon-stage)] focus:text-[var(--ink-inverse)] focus:rounded-[4px]"
      >
        Skip to main content
      </a>

      {/* Desktop Left Index Spine (216px persistent) */}
      <aside className="hidden lg:flex lg:w-[216px] lg:shrink-0 lg:flex-col lg:justify-between lg:sticky lg:top-0 lg:h-screen border-r border-[var(--border-hairline)] bg-[var(--ground)]/95 px-4 py-5">
        <div className="flex flex-col gap-6">
          <BrandLockup />
          <React.Suspense fallback={<StaticNavFallback />}>
            <SpineNavLinks />
          </React.Suspense>
        </div>
        <DockedWalletControl />
      </aside>

      {/* Mobile Header (<1024px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[60px] flex items-center justify-between px-4 border-b border-[var(--border-hairline)] bg-[var(--ground)]/95 backdrop-blur-sm">
        <BrandLockup />
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Open navigation menu"
              className="steel-btn size-11 inline-flex items-center justify-center cursor-pointer"
            >
              <List size={20} weight="bold" aria-hidden={true} />
            </button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-[272px] bg-[var(--ground)] border-r border-[var(--border-hairline)] p-5 flex flex-col justify-between"
          >
            <div className="flex flex-col gap-6">
              <SheetHeader className="text-left p-0">
                <SheetTitle className="sr-only">GrantSeal Navigation</SheetTitle>
                <SheetDescription className="sr-only">
                  Switch between active grant rounds, triage desk, round builder, and public ledger.
                </SheetDescription>
                <BrandLockup />
              </SheetHeader>
              <React.Suspense fallback={<StaticNavFallback />}>
                <SpineNavLinks onNavigate={() => setDrawerOpen(false)} />
              </React.Suspense>
            </div>
            <DockedWalletControl />
          </SheetContent>
        </Sheet>
      </header>

      <main
        id="main-content"
        className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
      >
        <div className="mx-auto w-full max-w-[1220px] min-w-0">{children}</div>
      </main>
    </div>
  );
}
