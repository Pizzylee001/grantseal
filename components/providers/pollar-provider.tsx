'use client';

import React, {
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import '@pollar/react/styles.css';
import { PollarProvider, usePollar } from '@pollar/react';
import { solanaWalletStandardAdapters } from '@pollar/solana-wallet-standard-adapter';
import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { toast } from 'sonner';

const SPL_MEMO_PROGRAM_ID = new PublicKey(
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
);

interface BrowserSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toBase58(): string };
  connect: () => Promise<{ publicKey: { toBase58(): string } }>;
  disconnect?: () => Promise<void>;
  signAndSendTransaction?: (
    tx: Transaction
  ) => Promise<{ signature: string } | string>;
}

interface GrantSealWalletContextValue {
  pollarConfigured: boolean;
  connected: boolean;
  address: string | null;
  providerLabel: 'pollar' | 'phantom' | 'solflare' | 'manual' | null;
  openConnect: () => void;
  connectBrowserSolana: () => Promise<string | null>;
  setManualAddress: (address: string) => void;
  disconnect: () => void;
  sendSolanaAttestedTransfer: (params: {
    recipient: string;
    amountSol: number;
    memo: string;
  }) => Promise<string>;
}

const GrantSealWalletContext = createContext<GrantSealWalletContextValue | null>(
  null
);

function getBrowserSolana(): BrowserSolanaProvider | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    phantom?: { solana?: BrowserSolanaProvider };
    solana?: BrowserSolanaProvider;
    solflare?: BrowserSolanaProvider;
  };
  return win.phantom?.solana ?? win.solana ?? win.solflare ?? null;
}

function getRpcUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    'https://api.devnet.solana.com'
  );
}

async function sendViaBrowserWallet(params: {
  provider: BrowserSolanaProvider;
  senderAddress: string;
  recipient: string;
  amountSol: number;
  memo: string;
}): Promise<string> {
  if (!params.provider.signAndSendTransaction) {
    throw new Error('Connected browser wallet does not support signAndSendTransaction.');
  }
  const connection = new Connection(getRpcUrl(), 'confirmed');
  const fromPubkey = new PublicKey(params.senderAddress);
  const toPubkey = new PublicKey(params.recipient);
  const lamports = Math.round(params.amountSol * LAMPORTS_PER_SOL);

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash('confirmed');

  const tx = new Transaction({
    feePayer: fromPubkey,
    recentBlockhash: blockhash,
  }).add(
    SystemProgram.transfer({
      fromPubkey,
      toPubkey,
      lamports,
    }),
    new TransactionInstruction({
      programId: SPL_MEMO_PROGRAM_ID,
      keys: [{ pubkey: fromPubkey, isSigner: true, isWritable: false }],
      data: new TextEncoder().encode(params.memo) as Buffer,
    })
  );

  const sent = await params.provider.signAndSendTransaction(tx);
  const signature = typeof sent === 'string' ? sent : sent.signature;

  await connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight },
    'confirmed'
  );
  return signature;
}

function PollarBridge({ children }: { children: React.ReactNode }) {
  const pollar = usePollar();
  const [browserAddress, setBrowserAddress] = useState<string | null>(null);
  const [browserProvider, setBrowserProvider] = useState<
    'phantom' | 'solflare' | 'manual' | null
  >(null);

  const solanaPollarWallet = useMemo(() => {
    const match = pollar.wallets.find((w) => w.chain === 'SOLANA');
    return match ?? pollar.wallet;
  }, [pollar.wallet, pollar.wallets]);

  const activeAddress = solanaPollarWallet?.address ?? browserAddress;
  const activeProvider: GrantSealWalletContextValue['providerLabel'] =
    solanaPollarWallet?.address ? 'pollar' : browserProvider;

  const value = useMemo<GrantSealWalletContextValue>(
    () => ({
      pollarConfigured: true,
      connected: Boolean(activeAddress),
      address: activeAddress,
      providerLabel: activeProvider,
      openConnect: () => {
        pollar.openLoginModal();
      },
      connectBrowserSolana: async () => {
        const provider = getBrowserSolana();
        if (!provider) {
          toast.error(
            'No Solana browser extension detected. Use Pollar email/social login or install Phantom.'
          );
          return null;
        }
        try {
          const resp = await provider.connect();
          const addr = resp.publicKey.toBase58();
          setBrowserAddress(addr);
          setBrowserProvider(provider.isSolflare ? 'solflare' : 'phantom');
          toast.success(`Connected ${addr.slice(0, 6)}…${addr.slice(-4)}`);
          return addr;
        } catch (err) {
          toast.error(
            err instanceof Error ? err.message : 'Wallet connection canceled.'
          );
          return null;
        }
      },
      setManualAddress: (addr: string) => {
        setBrowserAddress(addr.trim() || null);
        setBrowserProvider(addr.trim() ? 'manual' : null);
      },
      disconnect: () => {
        if (pollar.isAuthenticated) {
          pollar.logout();
        }
        const provider = getBrowserSolana();
        void provider?.disconnect?.();
        setBrowserAddress(null);
        setBrowserProvider(null);
      },
      sendSolanaAttestedTransfer: async ({ recipient, amountSol, memo }) => {
        if (solanaPollarWallet?.address && pollar.isAuthenticated) {
          const lamports = String(Math.round(amountSol * LAMPORTS_PER_SOL));
          const outcome = await pollar.sendPayment({
            chain: 'SOLANA',
            destination: recipient,
            amount: lamports,
          });
          if (outcome.status === 'success' || outcome.status === 'pending') {
            return outcome.hash;
          }
          throw new Error(
            outcome.status === 'error'
              ? outcome.details || 'Pollar Solana payment failed.'
              : 'Transaction requires co-sign confirmation.'
          );
        }

        const provider = getBrowserSolana();
        if (provider && browserAddress && browserProvider !== 'manual') {
          return sendViaBrowserWallet({
            provider,
            senderAddress: browserAddress,
            recipient,
            amountSol,
            memo,
          });
        }

        throw new Error(
          'Connect a funded Pollar or Phantom Solana Devnet wallet to sign from the browser.'
        );
      },
    }),
    [
      activeAddress,
      activeProvider,
      browserAddress,
      browserProvider,
      pollar,
      solanaPollarWallet,
    ]
  );

  return (
    <GrantSealWalletContext.Provider value={value}>
      {children}
    </GrantSealWalletContext.Provider>
  );
}

function FallbackWalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [providerLabel, setProviderLabel] = useState<
    'phantom' | 'solflare' | 'manual' | null
  >(null);

  const value = useMemo<GrantSealWalletContextValue>(
    () => ({
      pollarConfigured: false,
      connected: Boolean(address),
      address,
      providerLabel,
      openConnect: () => {
        const provider = getBrowserSolana();
        if (provider) {
          void provider
            .connect()
            .then((res) => {
              const addr = res.publicKey.toBase58();
              setAddress(addr);
              setProviderLabel(provider.isSolflare ? 'solflare' : 'phantom');
              toast.success(`Connected ${addr.slice(0, 6)}…${addr.slice(-4)}`);
            })
            .catch(() => {
              toast.error('Wallet connection canceled.');
            });
          return;
        }
        toast.info(
          'Add NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY in .env.local to activate Pollar email/social wallets, or install Phantom.'
        );
      },
      connectBrowserSolana: async () => {
        const provider = getBrowserSolana();
        if (!provider) {
          toast.error(
            'No Phantom or Solflare extension found. You can still enter a Solana Devnet wallet address directly in the form.'
          );
          return null;
        }
        try {
          const res = await provider.connect();
          const addr = res.publicKey.toBase58();
          setAddress(addr);
          setProviderLabel(provider.isSolflare ? 'solflare' : 'phantom');
          toast.success(`Connected ${addr.slice(0, 6)}…${addr.slice(-4)}`);
          return addr;
        } catch (err) {
          toast.error(
            err instanceof Error ? err.message : 'Wallet connection canceled.'
          );
          return null;
        }
      },
      setManualAddress: (addr: string) => {
        setAddress(addr.trim() || null);
        setProviderLabel(addr.trim() ? 'manual' : null);
      },
      disconnect: () => {
        const provider = getBrowserSolana();
        void provider?.disconnect?.();
        setAddress(null);
        setProviderLabel(null);
      },
      sendSolanaAttestedTransfer: async ({ recipient, amountSol, memo }) => {
        const provider = getBrowserSolana();
        if (!provider || !address || providerLabel === 'manual') {
          throw new Error(
            'Connect a Phantom/Solflare wallet or configure NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY / SOLANA_TREASURY_SECRET_KEY to execute on-chain.'
          );
        }
        return sendViaBrowserWallet({
          provider,
          senderAddress: address,
          recipient,
          amountSol,
          memo,
        });
      },
    }),
    [address, providerLabel]
  );

  return (
    <GrantSealWalletContext.Provider value={value}>
      {children}
    </GrantSealWalletContext.Provider>
  );
}

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function GrantSealWalletProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const isClient = useIsClient();
  const publishableKey =
    process.env.NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY?.trim() || '';

  const clientConfig = useMemo(
    () =>
      isClient && publishableKey
        ? {
            apiKey: publishableKey,
            walletAdapters: solanaWalletStandardAdapters(),
          }
        : null,
    [isClient, publishableKey]
  );

  if (!clientConfig) {
    return <FallbackWalletProvider>{children}</FallbackWalletProvider>;
  }

  return (
    <PollarProvider client={clientConfig}>
      <PollarBridge>{children}</PollarBridge>
    </PollarProvider>
  );
}

export function useGrantSealWallet(): GrantSealWalletContextValue {
  const ctx = useContext(GrantSealWalletContext);
  if (!ctx) {
    throw new Error(
      'useGrantSealWallet must be used inside GrantSealWalletProvider.'
    );
  }
  return ctx;
}
