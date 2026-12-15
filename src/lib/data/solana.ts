// Solana Devnet integration using @solana/web3.js + SPL Memo Program + Phantom Wallet.
// Records ONLY pseudonymous metadata (id, type, programId, pseudoId, amount, docHash, refTxId)
// on-chain so transactions are verifiable on Solana Explorer without leaking private data.

import {
  clusterApiUrl,
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import type { TxInput } from "./blockchain";
import type { LedgerTx } from "./types";

import { Buffer } from "buffer";

export const SOLANA_CLUSTER = "devnet" as const;

export const SOLANA_RPC_URL =
  (typeof import.meta !== "undefined" &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[
      "VITE_SOLANA_RPC_URL"
    ]) ||
  clusterApiUrl(SOLANA_CLUSTER);

/** Official SPL Memo v2 Program ID (available on Devnet, Testnet, and Mainnet-beta). */
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

export interface PhantomProvider {
  isPhantom?: boolean;
  publicKey?: { toString(): string } | null;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
  signAndSendTransaction(transaction: Transaction): Promise<{ signature: string }>;
  on(ev: string, cb: (...a: unknown[]) => void): void;
  removeListener?(ev: string, cb: (...a: unknown[]) => void): void;
}

export function getPhantomProvider(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    phantom?: { solana?: PhantomProvider };
    solana?: PhantomProvider;
  };
  const p = w.phantom?.solana ?? w.solana;
  return p?.isPhantom ? p : null;
}

export function getConnectedWalletAddress(): string | null {
  return getPhantomProvider()?.publicKey?.toString() ?? null;
}

export function getSolanaExplorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${encodeURIComponent(signature)}?cluster=${SOLANA_CLUSTER}`;
}

export function getSolanaConnection(): Connection {
  return new Connection(SOLANA_RPC_URL, "confirmed");
}

export async function getDevnetBalance(address: string): Promise<number> {
  const conn = getSolanaConnection();
  const lamports = await conn.getBalance(new PublicKey(address), "confirmed");
  return Number(lamports) / LAMPORTS_PER_SOL;
}

/** Poll Solana JSON-RPC over HTTP until confirmed or blockhash expires (avoids WebSocket failures). */
async function waitForSignatureConfirmation(
  conn: Connection,
  signature: string,
  lastValidBlockHeight: number | bigint,
): Promise<void> {
  const maxPollAttempts = 30;
  for (let attempt = 0; attempt < maxPollAttempts; attempt++) {
    const res = await conn.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const status = res.value[0];
    if (status) {
      if (status.err) {
        throw new Error(`Transaksi gagal di Solana Devnet: ${JSON.stringify(status.err)}`);
      }
      if (
        status.confirmationStatus === "confirmed" ||
        status.confirmationStatus === "finalized"
      ) {
        return;
      }
    }
    const currentHeight = await conn.getBlockHeight("confirmed").catch(() => 0);
    if (currentHeight > Number(lastValidBlockHeight)) {
      throw new Error("Waktu konfirmasi transaksi di Solana Devnet habis (blockhash kedaluwarsa).");
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  throw new Error(
    `Transaksi dikirim (${signature}) namun belum terkonfirmasi dalam batas waktu. Periksa di Solana Explorer.`,
  );
}

export async function requestDevnetAirdrop(address: string): Promise<{ signature: string }> {
  const conn = getSolanaConnection();
  const pubkey = new PublicKey(address);
  const { lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  const signature = await conn.requestAirdrop(pubkey, LAMPORTS_PER_SOL);
  await waitForSignatureConfirmation(conn, signature, lastValidBlockHeight);
  return { signature };
}

export interface OnChainProof {
  txHash: string;
  blockNumber: number;
  signer: string;
  explorerUrl: string;
}

/**
 * Build a pseudonymous Memo payload, sign & broadcast via Phantom to Solana Devnet,
 * and wait for confirmation so the transaction signature can be searched on Solana Explorer.
 */
export async function recordOnSolanaDevnet(input: TxInput): Promise<OnChainProof> {
  const provider = getPhantomProvider();
  if (!provider) {
    throw new Error(
      "Phantom Wallet belum terpasang di browser ini. Buka aplikasi di Chrome/Edge dengan ekstensi Phantom aktif.",
    );
  }

  let address = provider.publicKey?.toString() ?? null;
  if (!address) {
    try {
      const res = await provider.connect();
      address = res.publicKey.toString();
    } catch {
      throw new Error("Koneksi Phantom Wallet dibatalkan oleh pengguna.");
    }
  }

  const conn = getSolanaConnection();
  const payer = new PublicKey(address);

  const balanceLamports = await conn.getBalance(payer, "confirmed");
  if (Number(balanceLamports) < 5_000) {
    throw new Error(
      "Saldo SOL Devnet tidak mencukupi (0 SOL). Gunakan tombol 'Airdrop 1 SOL' di menu Wallet atau https://faucet.solana.com.",
    );
  }

  const memoPayload = JSON.stringify({
    app: "UMKM-FUND-TRACE",
    v: 1,
    id: input.id,
    type: input.type,
    programId: input.programId,
    pseudoId: input.recipientPseudoId,
    amount: input.amount,
    ts: input.timestamp,
    ...(input.docHash ? { docHash: input.docHash } : {}),
    ...(input.refTxId ? { refTxId: input.refTxId } : {}),
  });

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");

  const memoIx = new TransactionInstruction({
    keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
    programId: new PublicKey(MEMO_PROGRAM_ID),
    data: Buffer.from(memoPayload, "utf8"),
  });

  const tx = new Transaction({
    feePayer: payer,
    blockhash,
    lastValidBlockHeight,
  }).add(memoIx);

  let signature: string;
  try {
    console.log("[SOLANA] Transaction prepared");
console.log("[SOLANA] Transaction:", tx);
console.log("[SOLANA] Instructions:", tx.instructions);
console.log("[SOLANA] Instruction data type:",
  tx.instructions[0]?.data?.constructor?.name
);

console.log("[SOLANA] Calling Phantom...");

const sent = await provider.signAndSendTransaction(tx);

console.log("[SOLANA] Phantom returned:", sent);
    signature = sent.signature;
  
  } catch (err) {
    console.error("=== SOLANA TRANSACTION ERROR ===");
    console.error("Error object:", err);
    console.error("Error message:", err instanceof Error ? err.message : String(err));
    console.error("Error stack:", err instanceof Error ? err.stack : "No stack available");

    const msg = err instanceof Error ? err.message : String(err);

    if (
      msg.toLowerCase().includes("reject") ||
      msg.toLowerCase().includes("cancel")
    ) {
      throw new Error("Persetujuan transaksi dibatalkan di Phantom Wallet.");
    }

    throw new Error(`Gagal mengirim transaksi ke Solana Devnet: ${msg}`);
  }


  await waitForSignatureConfirmation(conn, signature, lastValidBlockHeight);

  let slot = 0;
  try {
    const txInfo = await conn.getTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    slot = Number(txInfo?.slot ?? (await conn.getSlot("confirmed")));
  } catch {
    slot = Number(await conn.getSlot("confirmed").catch(() => 0));
  }

  return {
    txHash: signature,
    blockNumber: slot,
    signer: address,
    explorerUrl: getSolanaExplorerTxUrl(signature),
  };
}

export interface SolanaVerificationResult {
  verified: boolean;
  slot?: number | undefined;
  blockTime?: number | null | undefined;
  memoMatched?: boolean | undefined;
  error?: string | undefined;
}

/** Verify a recorded transaction directly against Solana Devnet RPC. */
export async function verifySolanaDevnetTx(
  signature: string,
  expected: Pick<LedgerTx, "id" | "recipientPseudoId">,
): Promise<SolanaVerificationResult> {
  try {
    const conn = getSolanaConnection();
    const tx = await conn.getTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    if (!tx) {
      return {
        verified: false,
        error: "Transaksi belum ditemukan di Solana Devnet (pastikan cluster Devnet).",
      };
    }
    if (tx.meta?.err) {
      return {
        verified: false,
        slot: Number(tx.slot),
        error: `Transaksi tercatat dengan error on-chain: ${JSON.stringify(tx.meta.err)}`,
      };
    }
    const logs = (tx.meta?.logMessages ?? []).join("\n");
    const memoMatched =
      logs.includes(expected.id) && logs.includes(expected.recipientPseudoId);

    return {
      verified: true,
      slot: Number(tx.slot),
      blockTime: tx.blockTime !== undefined && tx.blockTime !== null ? Number(tx.blockTime) : null,
      memoMatched,
    };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : "Gagal memeriksa transaksi di Solana Devnet.",
    };
  }
}
