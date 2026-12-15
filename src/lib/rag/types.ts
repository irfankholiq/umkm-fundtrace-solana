 // RAG (Retrieval-Augmented Generation) — shared types
// Server-only runtime: used by server functions only, never bundled to client.

export interface DocChunk {
  id: string; // unique chunk id e.g. "doc-panduan.txt-0"
  docName: string; // original document name
  docCategory: string; // e.g. "panduan", "regulasi", "sistem"
  page?: number | undefined; // page number if applicable
  text: string; // chunk content
  embedding?: number[] | undefined; // vector, populated after embedding
}

export interface VectorEntry {
  chunk: DocChunk;
  embedding: number[];
}

export interface KnowledgeBase {
  entries: VectorEntry[];
  builtAt: string; // ISO timestamp
  totalChunks: number;
}

export interface RetrievalResult {
  chunk: DocChunk;
  score: number; // cosine similarity [0..1]
}

export interface RagQuestion {
  question: string;
  role: "admin" | "umkm" | "auditor";
  umkmId?: string | undefined; // present when role === "umkm"
  contextData?: AppContextData | undefined; // structured app data
}

export interface AppContextData {
  programs?: ProgramSummary[] | undefined;
  umkmInfo?: UmkmSummary | undefined;
  recentTransactions?: TxSummary[] | undefined;
  recentReports?: ReportSummary[] | undefined;
}

export interface ProgramSummary {
  id: string;
  name: string;
  budget: number;
  status: string;
  description: string;
}

export interface UmkmSummary {
  id: string;
  name: string;
  sector: string;
  status: string;
  programName: string;
  totalAllocated: number;
  totalUsed: number;
  totalVerified: number;
}

export interface TxSummary {
  id: string;
  type: string;
  amount: number;
  timestamp: string;
  programId: string;
  source?: string | undefined;
  txHash?: string | undefined;
  explorerUrl?: string | undefined;
}

export interface ReportSummary {
  id: string;
  category: string;
  amount: number;
  status: string;
  date: string;
}

export interface RagAnswer {
  answer: string;
  sources: SourceRef[];
  hasContext: boolean; // whether relevant context was found
  error?: string;
}

export interface SourceRef {
  docName: string;
  docCategory: string;
  page?: number | undefined;
  score: number;
  excerpt: string; // short excerpt from chunk
}

export interface IngestionResult {
  ok: boolean;
  chunksAdded: number;
  error?: string;
  docName?: string;
}
