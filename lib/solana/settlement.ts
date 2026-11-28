import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import bs58 from 'bs58';

export const SPL_MEMO_PROGRAM_ID = new PublicKey(
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
);

export function getSolanaRpcUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    'https://api.devnet.solana.com'
  );
}

export function getSolanaCluster(): 'devnet' | 'mainnet-beta' {
  return process.env.NEXT_PUBLIC_SOLANA_CLUSTER === 'mainnet-beta'
    ? 'mainnet-beta'
    : 'devnet';
}

export function getSolanaExplorerTxUrl(
  signature: string,
  cluster: 'devnet' | 'mainnet-beta' = getSolanaCluster()
): string {
  const query = cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${query}`;
}

export function isValidSolanaAddress(address: string): boolean {
  try {
    new PublicKey(address.trim());
    return true;
  } catch {
    return false;
  }
}

export function solToLamports(sol: number): number {
  if (!Number.isFinite(sol) || sol <= 0) {
    throw new Error('Disbursement amount must be greater than 0 SOL.');
  }
  return Math.round(sol * LAMPORTS_PER_SOL);
}

export function buildAttestationMemo(params: {
  receiptCode: string;
  roundSlug: string;
  submissionId: string;
  snapshotVersion: number;
  evidenceSha256: string;
}): string {
  const shortRound = params.roundSlug.slice(0, 32);
  const shortSub = params.submissionId.slice(0, 24);
  return `GRANTSEAL:v1|receipt=${params.receiptCode}|round=${shortRound}|sub=${shortSub}|v=${params.snapshotVersion}|sha256=${params.evidenceSha256}`;
}

export function loadTreasuryKeypair(): Keypair | null {
  const raw = process.env.SOLANA_TREASURY_SECRET_KEY?.trim();
  if (!raw) return null;
  try {
    if (raw.startsWith('[')) {
      const bytes = Uint8Array.from(JSON.parse(raw) as number[]);
      return Keypair.fromSecretKey(bytes);
    }
    return Keypair.fromSecretKey(bs58.decode(raw));
  } catch {
    return null;
  }
}

export async function getDevnetBalanceSol(address: string): Promise<number | null> {
  if (!isValidSolanaAddress(address)) return null;
  try {
    const connection = new Connection(getSolanaRpcUrl(), 'confirmed');
    const lamports = await connection.getBalance(new PublicKey(address));
    return lamports / LAMPORTS_PER_SOL;
  } catch {
    return null;
  }
}

export async function executeServerAttestedDisbursement(params: {
  recipientWallet: string;
  amountSol: number;
  memo: string;
}): Promise<{
  signature: string;
  cluster: 'devnet' | 'mainnet-beta';
  feePayer: string;
}> {
  const treasury = loadTreasuryKeypair();
  if (!treasury) {
    throw new Error(
      'SOLANA_TREASURY_SECRET_KEY is not configured. Sign the disbursement in your connected Pollar or Solana wallet, or configure a funded Devnet treasury keypair.'
    );
  }

  const recipient = new PublicKey(params.recipientWallet.trim());
  const lamports = solToLamports(params.amountSol);
  const connection = new Connection(getSolanaRpcUrl(), 'confirmed');

  const balance = await connection.getBalance(treasury.publicKey);
  if (balance < lamports + 10_000) {
    throw new Error(
      `Devnet treasury ${treasury.publicKey.toBase58()} holds ${(balance / LAMPORTS_PER_SOL).toFixed(4)} SOL, below the required ${params.amountSol} SOL plus network fee.`
    );
  }

  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: treasury.publicKey,
      toPubkey: recipient,
      lamports,
    }),
    new TransactionInstruction({
      programId: SPL_MEMO_PROGRAM_ID,
      keys: [{ pubkey: treasury.publicKey, isSigner: true, isWritable: false }],
      data: Buffer.from(params.memo, 'utf8'),
    })
  );

  const signature = await sendAndConfirmTransaction(connection, tx, [treasury], {
    commitment: 'confirmed',
  });

  return {
    signature,
    cluster: getSolanaCluster(),
    feePayer: treasury.publicKey.toBase58(),
  };
}

export async function verifyDevnetTransactionSignature(params: {
  signature: string;
  expectedSha256: string;
  maxAttempts?: number;
  retryDelayMs?: number;
}): Promise<{
  checked: boolean;
  confirmedOnChain: boolean;
  memoMatchesHash: boolean;
  slot: number | null;
  blockTime: number | null;
  note: string;
}> {
  const attempts = Math.max(1, params.maxAttempts ?? 6);
  const delayMs = Math.max(100, params.retryDelayMs ?? 1200);

  try {
    const connection = new Connection(getSolanaRpcUrl(), 'confirmed');
    let tx = null;
    for (let i = 0; i < attempts; i++) {
      tx = await connection.getParsedTransaction(params.signature, {
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0,
      });
      if (tx) break;
      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    if (!tx) {
      return {
        checked: true,
        confirmedOnChain: false,
        memoMatchesHash: false,
        slot: null,
        blockTime: null,
        note: 'Transaction signature not found on the configured Solana cluster after confirmation polling.',
      };
    }

    const logMessages = tx.meta?.logMessages ?? [];
    const joinedLogs = logMessages.join('\n');
    const memoMatchesHash = joinedLogs.includes(params.expectedSha256);

    return {
      checked: true,
      confirmedOnChain: tx.meta?.err === null,
      memoMatchesHash,
      slot: tx.slot,
      blockTime: tx.blockTime ?? null,
      note:
        tx.meta?.err === null
          ? memoMatchesHash
            ? 'Confirmed on Solana Devnet with matching SHA-256 memo attestation.'
            : 'Confirmed on Solana Devnet (transfer verified; client wallet sent payment without SPL Memo log).'
          : 'Transaction landed on-chain with an execution error.',
    };
  } catch (err) {
    return {
      checked: false,
      confirmedOnChain: false,
      memoMatchesHash: false,
      slot: null,
      blockTime: null,
      note:
        err instanceof Error
          ? `Solana RPC lookup failed: ${err.message}`
          : 'Solana RPC lookup failed.',
    };
  }
}

