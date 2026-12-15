// TanStack Start server functions for RAG operations.
// These run ONLY on the server — API keys are never exposed to the client.
// Use `createServerFn` from @tanstack/react-start.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { IngestionResult, RagAnswer, SourceRef } from "@/lib/rag/types";

// ─── Schemas ─────────────────────────────────────────────────────────────────

const AskSchema = z.object({
  question: z.string().min(1).max(1000),
  role: z.enum(["admin", "umkm", "auditor"]),
  umkmId: z.string().optional(),
  contextData: z
    .object({
      programs: z
        .array(
          z.object({
            id: z.string(),
            name: z.string(),
            budget: z.number(),
            status: z.string(),
            description: z.string(),
          }),
        )
        .optional(),
      umkmInfo: z
        .object({
          id: z.string(),
          name: z.string(),
          sector: z.string(),
          status: z.string(),
          programName: z.string(),
          totalAllocated: z.number(),
          totalUsed: z.number(),
          totalVerified: z.number(),
        })
        .optional(),
      recentTransactions: z
        .array(
          z.object({
            id: z.string(),
            type: z.string(),
            amount: z.number(),
            timestamp: z.string(),
            programId: z.string(),
            source: z.string().optional(),
            txHash: z.string().optional(),
            explorerUrl: z.string().optional(),
          }),
        )
        .optional(),
      recentReports: z
        .array(
          z.object({
            id: z.string(),
            category: z.string(),
            amount: z.number(),
            status: z.string(),
            date: z.string(),
          }),
        )
        .optional(),
    })
    .optional(),
});

const IngestTextSchema = z.object({
  text: z.string().min(10).max(500000),
  docName: z.string().min(1).max(200),
  docCategory: z.string().min(1).max(100),
});

const IngestFileSchema = z.object({
  fileName: z.string().min(1).max(200),
  fileContent: z.string(), // base64 encoded file content
  docCategory: z.string().min(1).max(100),
});

// ─── Server Functions ─────────────────────────────────────────────────────────

/**
 * Main RAG query endpoint.
 * Retrieves relevant documents and generates an AI answer.
 */
export const ragAsk = createServerFn({ method: "POST" })
  .validator((data: unknown) => AskSchema.parse(data))
  .handler(async ({ data }): Promise<RagAnswer> => {
    // Dynamic imports to keep server-only modules out of client bundle
    const { isAiConfigured } = await import("@/lib/rag/ai-provider");
    const { buildNotConfiguredResponse } = await import("@/lib/rag/prompt-builder");

    if (!isAiConfigured()) {
      return {
        answer: buildNotConfiguredResponse(),
        sources: [],
        hasContext: false,
        error: "AI_NOT_CONFIGURED",
      };
    }

    try {
      const { generateQueryEmbedding, generateAnswer } = await import("@/lib/rag/ai-provider");
      const { retrieve } = await import("@/lib/rag/vector-store");
      const { buildRagPrompt, buildNoContextResponse } = await import("@/lib/rag/prompt-builder");

      // Step 1: Generate embedding for the question
      const questionEmbedding = await generateQueryEmbedding(data.question);

      // Step 2: Retrieve relevant chunks
      const retrievalResults = retrieve(questionEmbedding, 5, 0.25);

      const hasAppData = Boolean(
        data.contextData?.umkmInfo ||
          (data.contextData?.programs && data.contextData.programs.length > 0) ||
          (data.contextData?.recentTransactions &&
            data.contextData.recentTransactions.length > 0) ||
          (data.contextData?.recentReports && data.contextData.recentReports.length > 0),
      );

      if (retrievalResults.length === 0 && !hasAppData) {
        return {
          answer: buildNoContextResponse(data.question),
          sources: [],
          hasContext: false,
        };
      }

      // Step 3: Build prompt with context
      const { prompt, sources } = buildRagPrompt(
        {
          question: data.question,
          role: data.role,
          umkmId: data.umkmId,
          contextData: data.contextData,
        },
        retrievalResults,
      );

      const hasContext = retrievalResults.length > 0 || hasAppData;

      // Step 4: Generate answer
      const answer = await generateAnswer(prompt);

      return {
        answer,
        sources,
        hasContext,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[RAG] Error:", message);

      const lower = message.toLowerCase();
      // Don't expose internal secrets or raw API keys to client
      const safeMessage =
        lower.includes("api key") || lower.includes("api_key_invalid") || lower.includes("401") || lower.includes("403")
          ? "API key tidak valid atau tidak memiliki izin. Periksa konfigurasi GEMINI_API_KEY di file .env"
          : lower.includes("quota") || lower.includes("rate") || lower.includes("429")
            ? "Batas penggunaan AI (rate limit / kuota) tercapai. Coba lagi dalam beberapa saat."
            : lower.includes("404") || lower.includes("not_found") || lower.includes("tidak ada model")
              ? "Model AI yang dipilih tidak tersedia untuk API key ini. Periksa pengaturan model atau coba lagi."
              : "Terjadi kesalahan saat memproses pertanyaan. Pastikan koneksi internet tersedia dan coba lagi.";

      return {
        answer: safeMessage,
        sources: [],
        hasContext: false,
        error: "AI_ERROR",
      };
    }
  });

/**
 * Ingest plain text as a knowledge base document.
 * Admin-only operation (validation must be done at route level too).
 */
export const ragIngestText = createServerFn({ method: "POST" })
  .validator((data: unknown) => IngestTextSchema.parse(data))
  .handler(async ({ data }): Promise<IngestionResult> => {
    const { isAiConfigured } = await import("@/lib/rag/ai-provider");

    if (!isAiConfigured()) {
      return { ok: false, chunksAdded: 0, error: "AI_NOT_CONFIGURED" };
    }

    try {
      const { generateEmbeddings } = await import("@/lib/rag/ai-provider");
      const { buildChunks } = await import("@/lib/rag/document-processor");
      const { upsertChunks } = await import("@/lib/rag/vector-store");

      const chunks = buildChunks(data.text, data.docName, data.docCategory);
      if (chunks.length === 0) {
        return { ok: false, chunksAdded: 0, error: "Teks terlalu pendek untuk diproses." };
      }

      const texts = chunks.map((c) => c.text);
      const embeddings = await generateEmbeddings(texts);

      upsertChunks(chunks, embeddings);

      return { ok: true, chunksAdded: chunks.length, docName: data.docName };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[RAG] Ingest error:", message);
      return { ok: false, chunksAdded: 0, error: message };
    }
  });

/**
 * Ingest a file (PDF/TXT/DOCX) as base64-encoded content.
 * Admin-only operation.
 */
export const ragIngestFile = createServerFn({ method: "POST" })
  .validator((data: unknown) => IngestFileSchema.parse(data))
  .handler(async ({ data }): Promise<IngestionResult> => {
    const { isAiConfigured } = await import("@/lib/rag/ai-provider");

    if (!isAiConfigured()) {
      return { ok: false, chunksAdded: 0, error: "AI_NOT_CONFIGURED" };
    }

    try {
      const { generateEmbeddings } = await import("@/lib/rag/ai-provider");
      const { extractTxt, extractPdf, extractDocx, buildChunks, inferCategory } = await import(
        "@/lib/rag/document-processor"
      );
      const { upsertChunks } = await import("@/lib/rag/vector-store");

      const buffer = Buffer.from(data.fileContent, "base64");
      const lowerName = data.fileName.toLowerCase();
      const category = data.docCategory || inferCategory(data.fileName);

      let text: string;
      if (lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
        text = extractTxt(buffer);
      } else if (lowerName.endsWith(".pdf")) {
        text = await extractPdf(buffer);
      } else if (lowerName.endsWith(".docx")) {
        text = await extractDocx(buffer);
      } else {
        // Try as plain text
        text = extractTxt(buffer);
      }

      if (text.startsWith("[Error") || text.startsWith("[Peringatan")) {
        return { ok: false, chunksAdded: 0, error: text, docName: data.fileName };
      }

      const chunks = buildChunks(text, data.fileName, category);
      if (chunks.length === 0) {
        return {
          ok: false,
          chunksAdded: 0,
          error: "Tidak ada teks yang dapat diekstrak dari file ini.",
          docName: data.fileName,
        };
      }

      const texts = chunks.map((c) => c.text);
      const embeddings = await generateEmbeddings(texts);

      upsertChunks(chunks, embeddings);

      return { ok: true, chunksAdded: chunks.length, docName: data.fileName };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[RAG] File ingest error:", message);
      return { ok: false, chunksAdded: 0, error: message, docName: data.fileName };
    }
  });

/**
 * List all documents in the knowledge base.
 */
export const ragListDocuments = createServerFn({ method: "GET" }).handler(async () => {
  const { listDocuments, getKbStats } = await import("@/lib/rag/vector-store");
  return {
    documents: listDocuments(),
    stats: getKbStats(),
  };
});

/**
 * Remove a document from the knowledge base.
 */
export const ragRemoveDocument = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ docName: z.string().min(1) }).parse(data))
  .handler(async ({ data }) => {
    const { removeDocument } = await import("@/lib/rag/vector-store");
    const removed = removeDocument(data.docName);
    return { ok: removed };
  });

/**
 * Get AI configuration status (without revealing keys).
 */
export const ragGetStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getAiStatus } = await import("@/lib/rag/ai-provider");
  return getAiStatus();
});

/**
 * Seed the knowledge base with built-in UMKM Fund Trace documentation.
 * This creates chunks from the static knowledge base text without needing a file upload.
 */
export const ragSeedBuiltinKnowledge = createServerFn({ method: "POST" }).handler(async () => {
  const { isAiConfigured } = await import("@/lib/rag/ai-provider");

  if (!isAiConfigured()) {
    return { ok: false, chunksAdded: 0, error: "AI_NOT_CONFIGURED" };
  }

  try {
    const { generateEmbeddings } = await import("@/lib/rag/ai-provider");
    const { buildChunks } = await import("@/lib/rag/document-processor");
    const { upsertChunks } = await import("@/lib/rag/vector-store");
    const { BUILTIN_KNOWLEDGE } = await import("@/lib/rag/builtin-knowledge");

    let total = 0;
    for (const doc of BUILTIN_KNOWLEDGE) {
      const chunks = buildChunks(doc.text, doc.name, doc.category);
      if (chunks.length > 0) {
        const texts = chunks.map((c) => c.text);
        const embeddings = await generateEmbeddings(texts);
        upsertChunks(chunks, embeddings);
        total += chunks.length;
      }
    }

    return { ok: true, chunksAdded: total };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, chunksAdded: 0, error: message };
  }
});
