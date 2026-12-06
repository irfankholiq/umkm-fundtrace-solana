// RAG Vector Store — in-memory cosine similarity search with JSON file persistence.
// Runs on the server only (TanStack Start server functions).
// No external database needed: suitable for prototype/academic use.

import type { DocChunk, KnowledgeBase, RetrievalResult, VectorEntry } from "./types";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

// Persist knowledge base to a file so it survives server restarts during dev.
// In production (SSR), path is relative to server working directory.
const KB_PATH = process.env["RAG_KB_PATH"]
  ? process.env["RAG_KB_PATH"]
  : path.join(os.tmpdir(), "umkm-fundtrace-kb.json");

let _memCache: KnowledgeBase | null = null;

export function loadKnowledgeBase(): KnowledgeBase {
  if (_memCache) return _memCache;
  try {
    if (fs.existsSync(KB_PATH)) {
      const raw = fs.readFileSync(KB_PATH, "utf-8");
      _memCache = JSON.parse(raw) as KnowledgeBase;
      return _memCache;
    }
  } catch {
    // ignore read errors — start fresh
  }
  _memCache = { entries: [], builtAt: new Date().toISOString(), totalChunks: 0 };
  return _memCache;
}

export function saveKnowledgeBase(kb: KnowledgeBase): void {
  _memCache = kb;
  try {
    fs.writeFileSync(KB_PATH, JSON.stringify(kb, null, 2), "utf-8");
  } catch (e) {
    console.warn("[RAG] Could not persist KB to disk:", e);
  }
}

/** Cosine similarity between two vectors. Returns value in [-1, 1]. */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/** Add or replace chunk entries for a given document name. */
export function upsertChunks(chunks: DocChunk[], embeddings: number[][]): void {
  const kb = loadKnowledgeBase();
  // Remove existing entries for the same docName
  const docName = chunks[0]?.docName;
  const filtered = docName
    ? kb.entries.filter((e) => e.chunk.docName !== docName)
    : kb.entries;

  const newEntries: VectorEntry[] = chunks.map((chunk, i) => ({
    chunk,
    embedding: embeddings[i] ?? [],
  }));

  const updated: KnowledgeBase = {
    entries: [...filtered, ...newEntries],
    builtAt: new Date().toISOString(),
    totalChunks: filtered.length + newEntries.length,
  };
  saveKnowledgeBase(updated);
}

/** Search the knowledge base by cosine similarity. */
export function retrieve(
  queryEmbedding: number[],
  topK = 5,
  minScore = 0.25,
): RetrievalResult[] {
  const kb = loadKnowledgeBase();
  if (kb.entries.length === 0) return [];

  const scored = kb.entries
    .map((entry) => ({
      chunk: entry.chunk,
      score: cosineSimilarity(queryEmbedding, entry.embedding),
    }))
    .filter((r) => r.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

/** List unique document names in the KB. */
export function listDocuments(): { docName: string; docCategory: string; chunkCount: number }[] {
  const kb = loadKnowledgeBase();
  const map = new Map<string, { docCategory: string; chunkCount: number }>();
  for (const entry of kb.entries) {
    const existing = map.get(entry.chunk.docName);
    if (existing) {
      existing.chunkCount++;
    } else {
      map.set(entry.chunk.docName, {
        docCategory: entry.chunk.docCategory,
        chunkCount: 1,
      });
    }
  }
  return Array.from(map.entries()).map(([docName, v]) => ({ docName, ...v }));
}

/** Remove a document from the KB by name. */
export function removeDocument(docName: string): boolean {
  const kb = loadKnowledgeBase();
  const before = kb.entries.length;
  const filtered = kb.entries.filter((e) => e.chunk.docName !== docName);
  if (filtered.length === before) return false;
  saveKnowledgeBase({ ...kb, entries: filtered, totalChunks: filtered.length });
  return true;
}

/** Clear the entire knowledge base. */
export function clearKnowledgeBase(): void {
  saveKnowledgeBase({ entries: [], builtAt: new Date().toISOString(), totalChunks: 0 });
}

/** Get KB stats. */
export function getKbStats(): { totalChunks: number; totalDocs: number; builtAt: string } {
  const kb = loadKnowledgeBase();
  const docs = new Set(kb.entries.map((e) => e.chunk.docName));
  return {
    totalChunks: kb.totalChunks,
    totalDocs: docs.size,
    builtAt: kb.builtAt,
  };
}
