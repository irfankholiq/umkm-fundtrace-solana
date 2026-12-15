// AI Provider abstraction layer for RAG.
// Supports Google Gemini (default) and OpenAI via environment variables.
// Includes automatic Gemini model discovery/fallback via ListModels so deprecated
// model names (404 NOT_FOUND) are automatically resolved to active models.
// Generation also falls back to other Gemini models when the current one is out of
// quota (429) or overloaded (503). Kuota free tier dihitung PER MODEL.
// API keys are NEVER exposed to the client — this module is server-only.

export type EmbeddingProvider = "gemini" | "openai" | "none";
export type GenerationProvider = "gemini" | "openai" | "none";
export type EmbeddingTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

export interface AiConfig {
  embeddingProvider: EmbeddingProvider;
  generationProvider: GenerationProvider;
  embeddingModel: string;
  generationModel: string;
  geminiApiKey?: string | undefined;
  openaiApiKey?: string | undefined;
}

const DEFAULT_GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
const DEFAULT_GEMINI_GENERATION_MODEL = "gemini-3.5-flash-lite";

const GEMINI_EMBEDDING_PREFERENCES = [
  "gemini-embedding-001",
  "gemini-embedding-2",
  "gemini-embedding-2-preview",
  "embedding-001",
  "text-embedding-004",
];

const GEMINI_GENERATION_PREFERENCES = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-4-hydrogen",
  "gemini-2.5-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
];

// Maksimal berapa model yang benar-benar dipanggil per pertanyaan (agar tidak lama
// dan tidak boros permintaan).
const MAX_GENERATION_MODEL_ATTEMPTS = 3;

// Batas waktu satu panggilan generate, dan batas total semua percobaan model per pertanyaan.
// Tanpa ini, koneksi yang menggantung membuat chat "memproses..." tanpa akhir.
const GEMINI_GENERATION_TIMEOUT_MS = 20_000;
const GEMINI_GENERATION_TOTAL_BUDGET_MS = 35_000;
const GEMINI_EMBEDDING_TIMEOUT_MS = 20_000;

// Status HTTP yang membuat kita pindah ke model cadangan (408 = timeout buatan kita).
const FALLBACK_STATUSES = new Set([404, 408, 429, 500, 502, 503, 504]);

// In-memory cache of working resolved models per API key fingerprint
let cachedGeminiModels: {
  keySuffix: string;
  embeddingModel?: string;
  generationModel?: string;
} | null = null;

function getKeySuffix(key: string): string {
  return key.slice(-6);
}

/** Error HTTP dari Gemini dengan status code, agar mudah diputuskan fallback-nya. */
class GeminiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GeminiHttpError";
    this.status = status;
  }
}

// Model yang baru saja gagal (kuota habis / tidak ada) dilewati sementara,
// supaya pertanyaan berikutnya tidak membuang waktu mencobanya lagi.
const modelCooldown = new Map<string, { until: number; error: GeminiHttpError }>();

function cooldownKey(apiKey: string, model: string): string {
  return `${getKeySuffix(apiKey)}:${model}`;
}

function setModelCooldown(apiKey: string, model: string, error: GeminiHttpError): void {
  let ms = 0;
  if (error.status === 404) {
    ms = 60 * 60 * 1000; // model tidak ada: 1 jam
  } else if (error.status === 408) {
    ms = 60 * 1000; // model terlalu lambat: lewati 1 menit
  } else if (error.status === 429) {
    ms = /per ?day/i.test(error.message) ? 30 * 60 * 1000 : 60 * 1000; // harian: 30 menit, per menit: 1 menit
  }
  if (ms > 0) {
    modelCooldown.set(cooldownKey(apiKey, model), { until: Date.now() + ms, error });
  }
}

function getModelCooldown(apiKey: string, model: string): GeminiHttpError | null {
  const key = cooldownKey(apiKey, model);
  const entry = modelCooldown.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.until) {
    modelCooldown.delete(key);
    return null;
  }
  return entry.error;
}

/** Daftar model cadangan tambahan dari env: RAG_GENERATION_FALLBACK_MODELS=model-a,model-b */
function getEnvFallbackModels(): string[] {
  const raw = process.env["RAG_GENERATION_FALLBACK_MODELS"];
  if (!raw) return [];
  return raw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

/** Read AI config from environment variables. */
export function getAiConfig(): AiConfig {
  const geminiKey = process.env["GEMINI_API_KEY"]?.trim() || process.env["GOOGLE_API_KEY"]?.trim();
  const openaiKey = process.env["OPENAI_API_KEY"]?.trim();

  // Auto-detect provider from available keys
  let embeddingProvider: EmbeddingProvider = "none";
  let generationProvider: GenerationProvider = "none";

  if (geminiKey) {
    embeddingProvider = "gemini";
    generationProvider = "gemini";
  } else if (openaiKey) {
    embeddingProvider = "openai";
    generationProvider = "openai";
  }

  // Allow explicit override via env vars
  const explicitEmb = process.env["RAG_EMBEDDING_PROVIDER"] as EmbeddingProvider | undefined;
  const explicitGen = process.env["RAG_GENERATION_PROVIDER"] as GenerationProvider | undefined;
  if (explicitEmb) embeddingProvider = explicitEmb;
  if (explicitGen) generationProvider = explicitGen;

  const envEmbModel = process.env["RAG_EMBEDDING_MODEL"]?.trim();
  const envGenModel = process.env["RAG_GENERATION_MODEL"]?.trim();

  const cached =
    geminiKey && cachedGeminiModels?.keySuffix === getKeySuffix(geminiKey)
      ? cachedGeminiModels
      : null;

  return {
    embeddingProvider,
    generationProvider,
    embeddingModel:
      envEmbModel ||
      (embeddingProvider === "gemini"
        ? (cached?.embeddingModel ?? DEFAULT_GEMINI_EMBEDDING_MODEL)
        : "text-embedding-3-small"),
    generationModel:
      envGenModel ||
      (generationProvider === "gemini"
        ? (cached?.generationModel ?? DEFAULT_GEMINI_GENERATION_MODEL)
        : "gpt-4o-mini"),
    ...(geminiKey ? { geminiApiKey: geminiKey } : {}),
    ...(openaiKey ? { openaiApiKey: openaiKey } : {}),
  };
}

/** Check if AI is configured and ready. */
export function isAiConfigured(): boolean {
  const cfg = getAiConfig();
  return cfg.embeddingProvider !== "none" && cfg.generationProvider !== "none";
}

/** Get human-readable status of AI configuration. */
export function getAiStatus(): {
  configured: boolean;
  embeddingProvider: string;
  generationProvider: string;
  embeddingModel: string;
  generationModel: string;
  missingKeys: string[];
} {
  const cfg = getAiConfig();
  const missingKeys: string[] = [];
  if (!cfg.geminiApiKey && !cfg.openaiApiKey) {
    missingKeys.push("GEMINI_API_KEY (atau GOOGLE_API_KEY) atau OPENAI_API_KEY");
  }
  return {
    configured: cfg.embeddingProvider !== "none",
    embeddingProvider: cfg.embeddingProvider,
    generationProvider: cfg.generationProvider,
    embeddingModel: cfg.embeddingModel,
    generationModel: cfg.generationModel,
    missingKeys,
  };
}

/** Generate embeddings for a list of texts. Returns array of embedding vectors. */
export async function generateEmbeddings(
  texts: string[],
  taskType: EmbeddingTaskType = "RETRIEVAL_DOCUMENT",
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const cfg = getAiConfig();

  if (cfg.embeddingProvider === "gemini" && cfg.geminiApiKey) {
    return generateGeminiEmbeddings(texts, cfg.geminiApiKey, cfg.embeddingModel, taskType);
  }

  if (cfg.embeddingProvider === "openai" && cfg.openaiApiKey) {
    return generateOpenAiEmbeddings(texts, cfg.openaiApiKey, cfg.embeddingModel);
  }

  throw new Error(
    "AI embedding belum dikonfigurasi. Tambahkan GEMINI_API_KEY atau OPENAI_API_KEY ke file .env",
  );
}

/** Generate a single embedding for a query text. */
export async function generateQueryEmbedding(text: string): Promise<number[]> {
  const embeddings = await generateEmbeddings([text], "RETRIEVAL_QUERY");
  return embeddings[0]!;
}

/** Generate a text answer given a prompt (with RAG context). */
export async function generateAnswer(prompt: string): Promise<string> {
  const cfg = getAiConfig();

  if (cfg.generationProvider === "gemini" && cfg.geminiApiKey) {
    return generateGeminiAnswer(prompt, cfg.geminiApiKey, cfg.generationModel);
  }

  if (cfg.generationProvider === "openai" && cfg.openaiApiKey) {
    return generateOpenAiAnswer(prompt, cfg.openaiApiKey, cfg.generationModel);
  }

  throw new Error(
    "AI generation belum dikonfigurasi. Tambahkan GEMINI_API_KEY atau OPENAI_API_KEY ke file .env",
  );
}

// ─── Gemini Model Discovery ──────────────────────────────────────────────────

interface GeminiModelInfo {
  id: string;
  supportedMethods: string[];
}

async function listGeminiModels(apiKey: string): Promise<GeminiModelInfo[]> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
  );
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini ListModels error: ${response.status} ${err}`);
  }
  const data = (await response.json()) as {
    models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
  };
  return (data.models ?? [])
    .filter((m) => typeof m.name === "string")
    .map((m) => ({
      id: m.name!.replace(/^models\//, ""),
      supportedMethods: m.supportedGenerationMethods ?? [],
    }));
}

async function resolveGeminiEmbeddingModel(apiKey: string, failedModel?: string): Promise<string> {
  const models = await listGeminiModels(apiKey);
  const supported = models.filter(
    (m) => m.supportedMethods.includes("embedContent") && m.id !== failedModel,
  );
  if (supported.length === 0) {
    throw new Error("Tidak ada model embedding Gemini yang tersedia untuk API key ini.");
  }

  for (const pref of GEMINI_EMBEDDING_PREFERENCES) {
    const match = supported.find((m) => m.id === pref || m.id.startsWith(pref));
    if (match) {
      cacheResolvedModel(apiKey, "embedding", match.id);
      return match.id;
    }
  }

  const fallback = supported[0]!.id;
  cacheResolvedModel(apiKey, "embedding", fallback);
  return fallback;
}

async function resolveGeminiGenerationModel(apiKey: string, failedModel?: string): Promise<string> {
  const models = await listGeminiModels(apiKey);
  const excludedKeywords = ["tts", "image", "audio", "robotics", "computer-use", "deep-research", "embedding", "aqa", "veo", "imagen"];
  const supported = models.filter(
    (m) =>
      m.supportedMethods.includes("generateContent") &&
      m.id !== failedModel &&
      m.id.includes("gemini") &&
      !excludedKeywords.some((kw) => m.id.toLowerCase().includes(kw)),
  );
  if (supported.length === 0) {
    throw new Error("Tidak ada model generasi Gemini yang tersedia untuk API key ini.");
  }

  for (const pref of GEMINI_GENERATION_PREFERENCES) {
    const match = supported.find((m) => m.id === pref || m.id.startsWith(pref));
    if (match) {
      cacheResolvedModel(apiKey, "generation", match.id);
      return match.id;
    }
  }

  const flash = supported.find((m) => m.id.includes("flash"));
  const chosen = flash?.id ?? supported[0]!.id;
  cacheResolvedModel(apiKey, "generation", chosen);
  return chosen;
}

function cacheResolvedModel(apiKey: string, kind: "embedding" | "generation", modelId: string): void {
  const keySuffix = getKeySuffix(apiKey);
  if (!cachedGeminiModels || cachedGeminiModels.keySuffix !== keySuffix) {
    cachedGeminiModels = { keySuffix };
  }
  if (kind === "embedding") {
    cachedGeminiModels.embeddingModel = modelId;
  } else {
    cachedGeminiModels.generationModel = modelId;
  }
}

// ─── Gemini Implementation ───────────────────────────────────────────────────

async function generateGeminiEmbeddings(
  texts: string[],
  apiKey: string,
  model: string,
  taskType: EmbeddingTaskType,
  allowFallback = true,
): Promise<number[][]> {
  // Try batchEmbedContents in chunks of 20 first for speed & rate-limit efficiency
  const BATCH_SIZE = 20;
  try {
    const allVectors: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const slice = texts.slice(i, i + BATCH_SIZE);
      const batchVectors = await callGeminiBatchEmbed(slice, apiKey, model, taskType);
      allVectors.push(...batchVectors);
    }
    return allVectors;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);

    // If model was not found (404), auto-discover an active embedding model and retry once
    if (allowFallback && msg.includes("404")) {
      const nextModel = await resolveGeminiEmbeddingModel(apiKey, model);
      console.info(`[RAG] Embedding model "${model}" tidak tersedia, beralih ke "${nextModel}"`);
      return generateGeminiEmbeddings(texts, apiKey, nextModel, taskType, false);
    }

    // If batchEmbedContents is unsupported (400), fall back to single embedContent calls
    if (msg.includes("400")) {
      return generateGeminiEmbeddingsSequential(texts, apiKey, model, taskType, allowFallback);
    }

    throw err;
  }
}

async function callGeminiBatchEmbed(
  texts: string[],
  apiKey: string,
  model: string,
  taskType: EmbeddingTaskType,
): Promise<number[][]> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:batchEmbedContents?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(GEMINI_EMBEDDING_TIMEOUT_MS),
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model: `models/${model}`,
          content: { parts: [{ text: text.slice(0, 2048) }] },
          taskType,
        })),
      }),
    },
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini embedding error: ${response.status} ${err}`);
  }

  const data = (await response.json()) as {
    embeddings?: Array<{ values?: number[] }>;
  };
  if (!data.embeddings || data.embeddings.length !== texts.length) {
    throw new Error("Gemini batch embedding: respons tidak valid");
  }
  return data.embeddings.map((e) => {
    if (!e.values) throw new Error("Gemini batch embedding: vektor kosong");
    return e.values;
  });
}

async function generateGeminiEmbeddingsSequential(
  texts: string[],
  apiKey: string,
  model: string,
  taskType: EmbeddingTaskType,
  allowFallback = true,
): Promise<number[][]> {
  const results: number[][] = [];

  for (const text of texts) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: `models/${model}`,
          content: { parts: [{ text: text.slice(0, 2048) }] },
          taskType,
        }),
      },
    );

    if (!response.ok) {
      const err = await response.text();
      if (allowFallback && response.status === 404) {
        const nextModel = await resolveGeminiEmbeddingModel(apiKey, model);
        return generateGeminiEmbeddingsSequential(texts, apiKey, nextModel, taskType, false);
      }
      throw new Error(`Gemini embedding error: ${response.status} ${err}`);
    }

    const data = (await response.json()) as { embedding?: { values?: number[] } };
    const values = data.embedding?.values;
    if (!values) throw new Error("Gemini embedding: respons tidak valid");
    results.push(values);
  }

  return results;
}

/** Satu panggilan generateContent ke satu model tertentu. */
async function callGeminiGenerate(prompt: string, apiKey: string, model: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(GEMINI_GENERATION_TIMEOUT_MS),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1024,
            topP: 0.8,
          },
          safetySettings: [
            { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
            { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
          ],
        }),
      },
    );
  } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new GeminiHttpError(
        `Gemini generation error: 408 timeout setelah ${GEMINI_GENERATION_TIMEOUT_MS / 1000} detik (model ${model})`,
        408,
      );
    }
    throw err;
  }

  if (!response.ok) {
    const err = await response.text();
    throw new GeminiHttpError(`Gemini generation error: ${response.status} ${err}`, response.status);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
    promptFeedback?: { blockReason?: string };
  };

  if (data.promptFeedback?.blockReason) {
    throw new Error(`Konten diblokir: ${data.promptFeedback.blockReason}`);
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini: respons kosong");
  return text;
}

/**
 * Generate jawaban dengan model utama, lalu otomatis pindah ke model cadangan
 * bila model sedang kehabisan kuota (429), overload (503/5xx), atau tidak ada (404).
 * Urutan: model utama → RAG_GENERATION_FALLBACK_MODELS → daftar preferensi bawaan.
 */
async function generateGeminiAnswer(
  prompt: string,
  apiKey: string,
  primaryModel: string,
): Promise<string> {
  const candidates = Array.from(
    new Set([primaryModel, ...getEnvFallbackModels(), ...GEMINI_GENERATION_PREFERENCES]),
  );

  const errors: GeminiHttpError[] = [];
  let attempts = 0;
  const startedAt = Date.now();

  for (const model of candidates) {
    if (attempts >= MAX_GENERATION_MODEL_ATTEMPTS) break;
    if (attempts > 0 && Date.now() - startedAt > GEMINI_GENERATION_TOTAL_BUDGET_MS) break;

    // Lewati model yang baru saja gagal karena kuota/tidak ada.
    const cooled = getModelCooldown(apiKey, model);
    if (cooled) {
      errors.push(cooled);
      continue;
    }

    attempts++;
    try {
      const text = await callGeminiGenerate(prompt, apiKey, model);
      if (model !== primaryModel) {
        console.info(`[RAG] Model "${primaryModel}" tidak bisa dipakai, jawaban dari "${model}"`);
      }
      return text;
    } catch (err) {
      if (err instanceof GeminiHttpError && FALLBACK_STATUSES.has(err.status)) {
        console.warn(`[RAG] Model "${model}" gagal (${err.status}), mencoba model lain...`);
        setModelCooldown(apiKey, model, err);
        errors.push(err);
        continue;
      }
      // Error lain (API key salah, konten diblokir, dll) tidak diselesaikan dengan ganti model.
      throw err;
    }
  }

  // Semua model gagal karena 404: coba temukan model aktif lewat ListModels.
  if (errors.length > 0 && errors.every((e) => e.status === 404)) {
    const resolved = await resolveGeminiGenerationModel(apiKey, primaryModel);
    console.info(`[RAG] Generation model "${primaryModel}" tidak tersedia, beralih ke "${resolved}"`);
    return callGeminiGenerate(prompt, apiKey, resolved);
  }

  // Lempar error yang paling informatif: kuota dulu, lalu overload, lalu yang pertama.
  const pick =
    errors.find((e) => e.status === 429) ?? errors.find((e) => e.status === 503) ?? errors[0];
  if (pick) throw pick;
  throw new Error("Gemini generation error: tidak ada model yang dapat dipakai");
}

// ─── OpenAI Implementation ───────────────────────────────────────────────────

async function generateOpenAiEmbeddings(
  texts: string[],
  apiKey: string,
  model: string,
): Promise<number[][]> {
  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      input: texts.map((t) => t.slice(0, 8192)),
      model,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI embedding error: ${response.status} ${err}`);
  }

  const data = (await response.json()) as {
    data?: Array<{ embedding: number[]; index: number }>;
  };
  if (!data.data) throw new Error("OpenAI embedding: respons tidak valid");

  // Sort by index to maintain order
  const sorted = [...data.data].sort((a, b) => a.index - b.index);
  return sorted.map((d) => d.embedding);
}

async function generateOpenAiAnswer(
  prompt: string,
  apiKey: string,
  model: string,
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      max_tokens: 1024,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI generation error: ${response.status} ${err}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI: respons kosong");
  return text;
}
