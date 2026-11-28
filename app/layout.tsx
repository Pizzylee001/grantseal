import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Outfit, Rubik } from 'next/font/google';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { GrantSealWalletProvider } from '@/components/providers/pollar-provider';
import { AppShell } from '@/components/grantseal/app-shell';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-outfit',
  display: 'swap',
});

const rubik = Rubik({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-rubik',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://grantseal-alpha.vercel.app'
  ),
  title: 'GrantSeal | Live-Audited Solana Grant Disbursement Desk',
  description:
    'Crawl live builder demos with Firecrawl, hear multilingual reviewer briefs with ElevenLabs, track v1 to v2 revision diffs in Supabase, and seal attested Solana Devnet tranche payouts.',
  openGraph: {
    title: 'GrantSeal | Live-Audited Solana Grant Disbursement Desk',
    description:
      'Live Firecrawl rubric audits, ElevenLabs EN/ES reviewer briefs, Supabase v1 to v2 revision diffs, Pollar wallets, and SHA-256 attested Solana Devnet payouts.',
    type: 'website',
    siteName: 'GrantSeal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GrantSeal | Live-Audited Solana Grant Disbursement Desk',
    description:
      'Audit the live demo. Seal the Solana payout with Firecrawl, ElevenLabs, Pollar, and Supabase.',
  },
};

export const viewport: Viewport = {
  themeColor: '#E8EBF0',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${rubik.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <div className="titanium-grain" aria-hidden="true" />
        <TooltipProvider delayDuration={150}>
          <GrantSealWalletProvider>
            <AppShell>{children}</AppShell>
          </GrantSealWalletProvider>
        </TooltipProvider>
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}
