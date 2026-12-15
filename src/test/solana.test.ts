import { describe, expect, it, vi } from "vitest";
import * as A from "@/lib/data/actions";
import { mockChain } from "@/lib/data/blockchain";
import { accounts, buildSeed } from "@/lib/data/seed";
import {
  getSolanaExplorerTxUrl,
  MEMO_PROGRAM_ID,
  recordOnSolanaDevnet,
  verifySolanaDevnetTx,
} from "@/lib/data/solana";

const admin = accounts[0]!;
const now = "2026-12-13T11:00:00.000Z";

describe("Solana Devnet integration", () => {
  it("builds valid Solana Explorer Devnet URLs", () => {
    const sig = "5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW";
    expect(getSolanaExplorerTxUrl(sig)).toBe(
      `https://explorer.solana.com/tx/${sig}?cluster=devnet`,
    );
  });

  it("commits on-chain Solana Devnet proof cleanly into LedgerTx without exposing private data", () => {
    const db = buildSeed();
    const u = db.umkms[0]!;
    const sig = "5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW";
    const explorerUrl = getSolanaExplorerTxUrl(sig);

    const res = A.allocate(
      db,
      admin,
      { programId: u.programId, umkmId: u.id, amount: 5_000_000, note: "Tahap Devnet" },
      now,
      {
        txHash: sig,
        blockNumber: 345678901,
        signer: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
        explorerUrl,
      },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const recorded = res.db.ledger.at(-1)!;
    expect(recorded.source).toBe("SOLANA_DEVNET");
    expect(recorded.status).toBe("Terkonfirmasi (Solana Devnet)");
    expect(recorded.txHash).toBe(sig);
    expect(recorded.blockNumber).toBe(345678901);
    expect(recorded.explorerUrl).toBe(explorerUrl);
    expect(recorded.recipientPseudoId).toBe(u.pseudoId);
    expect(mockChain.verifyTx(recorded)).toBe(true);
  });

  it("records a pseudonymous SPL Memo transaction through Phantom and verifies on Devnet RPC", async () => {
    const fakeWallet = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
    const fakeSig =
      "4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn3Z5R8G7q8P2wP7f4qH2xQ1s5u6v7w8x9y1z2a3b4c5d6";
    const fakeBlockhash = "GHtXQBsoZHVnNFa9YevAzFr17DJjgHXk3ycTKD5xD3Zi";

    let capturedMemo = "";
    const signAndSendTransaction = vi.fn(async (tx: { instructions: Array<{ programId: { toBase58(): string }; data: Uint8Array }> }) => {
      const ix = tx.instructions[0]!;
      expect(ix.programId.toBase58()).toBe(MEMO_PROGRAM_ID);
      capturedMemo = new TextDecoder().decode(ix.data);
      return { signature: fakeSig };
    });

    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      phantom: {
        solana: {
          isPhantom: true,
          publicKey: { toString: () => fakeWallet },
          connect: vi.fn(),
          disconnect: vi.fn(),
          signAndSendTransaction,
          on: vi.fn(),
        },
      },
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { method?: string; id?: unknown };
      const id = body.id ?? 1;
      if (body.method === "getBalance") {
        return new Response(
          JSON.stringify({ jsonrpc: "2.0", id, result: { context: { slot: 100 }, value: 1_000_000_000 } }),
        );
      }
      if (body.method === "getLatestBlockhash") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              context: { slot: 100 },
              value: { blockhash: fakeBlockhash, lastValidBlockHeight: 200 },
            },
          }),
        );
      }
      if (body.method === "getSignatureStatuses") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              context: { slot: 101 },
              value: [{ slot: 101, confirmations: 1, err: null, confirmationStatus: "confirmed" }],
            },
          }),
        );
      }
      if (body.method === "getTransaction") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              slot: 101,
              blockTime: 1765620000,
              meta: {
                err: null,
                fee: 5000,
                preBalances: [1_000_000_000, 0],
                postBalances: [999_995_000, 0],
                innerInstructions: [],
                logMessages: [
                  `Program ${MEMO_PROGRAM_ID} invoke [1]`,
                  `Program log: Memo (len 120): "${capturedMemo.replace(/"/g, '\\"')}"`,
                ],
                preTokenBalances: [],
                postTokenBalances: [],
                rewards: [],
                loadedAddresses: { writable: [], readonly: [] },
              },
              transaction: {
                message: {
                  header: {
                    numRequiredSignatures: 1,
                    numReadonlySignedAccounts: 0,
                    numReadonlyUnsignedAccounts: 1,
                  },
                  accountKeys: [fakeWallet, MEMO_PROGRAM_ID],
                  recentBlockhash: fakeBlockhash,
                  instructions: [
                    {
                      programIdIndex: 1,
                      accounts: [0],
                      data: "3Bxs4",
                    },
                  ],
                },
                signatures: [fakeSig],
              },
            },
          }),
        );
      }
      return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: 101 }));
    }) as typeof fetch;

    try {
      const proof = await recordOnSolanaDevnet({
        id: "TX-099",
        type: "ALOKASI",
        programId: "PRG-001",
        recipientPseudoId: "PSN-DEADBEEF",
        amount: 10_000_000,
        timestamp: now,
      });

      expect(proof.txHash).toBe(fakeSig);
      expect(proof.blockNumber).toBe(101);
      expect(proof.signer).toBe(fakeWallet);
      expect(proof.explorerUrl).toContain("cluster=devnet");

      const parsed = JSON.parse(capturedMemo) as Record<string, unknown>;
      expect(parsed["id"]).toBe("TX-099");
      expect(parsed["pseudoId"]).toBe("PSN-DEADBEEF");
      expect(parsed["amount"]).toBe(10_000_000);
      expect(JSON.stringify(parsed)).not.toContain("Kopi Nusantara");

      const verification = await verifySolanaDevnetTx(fakeSig, {
        id: "TX-099",
        recipientPseudoId: "PSN-DEADBEEF",
      });
      expect(verification.verified).toBe(true);
      expect(verification.slot).toBe(101);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
