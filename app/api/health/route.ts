import { NextResponse } from 'next/server';
import { getStorageMode } from '@/lib/db/store';
import {
  getDevnetBalanceSol,
  getSolanaCluster,
  getSolanaRpcUrl,
  loadTreasuryKeypair,
} from '@/lib/solana/settlement';

export async function GET() {
  const treasury = loadTreasuryKeypair();
  const treasuryAddress = treasury ? treasury.publicKey.toBase58() : null;
  const treasuryBalanceSol = treasuryAddress
    ? await getDevnetBalanceSol(treasuryAddress)
    : null;

  return NextResponse.json({
    ok: true,
    storageMode: getStorageMode(),
    integrations: {
      supabase: getStorageMode() === 'supabase',
      firecrawl: Boolean(process.env.FIRECRAWL_API_KEY?.trim()),
      elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
      pollar: Boolean(process.env.NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY?.trim()),
      solanaTreasury: Boolean(treasuryAddress),
    },
    solana: {
      cluster: getSolanaCluster(),
      rpcUrl: getSolanaRpcUrl(),
      treasuryAddress,
      treasuryBalanceSol,
    },
  });
}
