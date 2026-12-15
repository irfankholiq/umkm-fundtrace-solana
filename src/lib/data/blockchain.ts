// Mock blockchain adapter. Produces deterministic, chained hashes derived from the
// transaction payload so records are reproducible. This is NOT a public chain.
// Replace `mockChain` with an ethers.js adapter (Hardhat/Ganache) later; the
// network config lives in `chainConfig`, never inside UI components.
import type { LedgerTx, TxType } from "./types";

export const chainConfig = {
  mode: "solana-devnet" as "simulation" | "solana-devnet",
  cluster: "devnet" as const,
  rpcUrl: "https://api.devnet.solana.com",
  memoProgramId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
};

/** Deterministic 256-bit hex digest (simulation stand-in for keccak256/SHA-256). */
export function simHash(input: string): string {
  let out = "";
  for (let round = 0; round < 4; round++) {
    let h1 = 0xdeadbeef ^ round,
      h2 = 0x41c6ce57 ^ (round * 7919);
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    out += (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
  }
  return "0x" + out;
}

export interface TxInput {
  id: string;
  type: TxType;
  programId: string;
  recipientPseudoId: string;
  amount: number;
  timestamp: string;
  docHash?: string;
  refTxId?: string;
}

export const mockChain = {
  record(input: TxInput, ledger: LedgerTx[]): LedgerTx {
    const prev = ledger[ledger.length - 1];
    const prevHash = prev ? prev.txHash : "0x" + "0".repeat(64);
    const payload = JSON.stringify({ ...input, prevHash });
    return {
      ...input,
      prevHash,
      txHash: simHash(payload),
      blockNumber: (prev?.blockNumber ?? 1000) + 1,
      source: "SIMULASI",
      status: "Terkonfirmasi (Simulasi)",
    };
  },
  /** Re-derive a tx hash from its payload to detect tampering (local simulation records). */
  verifyTx(tx: LedgerTx): boolean {
    if (tx.source === "SOLANA_DEVNET") {
      return Boolean(tx.txHash && tx.txHash.length >= 32);
    }
    const {
      prevHash,
      txHash: _h,
      blockNumber: _b,
      source: _s,
      status: _st,
      signer: _sg,
      explorerUrl: _ex,
      ...input
    } = tx;
    const payload = JSON.stringify({
      id: input.id,
      type: input.type,
      programId: input.programId,
      recipientPseudoId: input.recipientPseudoId,
      amount: input.amount,
      timestamp: input.timestamp,
      ...(input.docHash !== undefined ? { docHash: input.docHash } : {}),
      ...(input.refTxId !== undefined ? { refTxId: input.refTxId } : {}),
      prevHash,
    });
    return simHash(payload) === tx.txHash;
  },
};
