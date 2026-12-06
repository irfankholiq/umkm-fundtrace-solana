// AI Provider abstraction layer for RAG.
// Supports Google Gemini (default) and OpenAI via environment variables.
// Includes automatic Gemini model discovery/fallback via ListModels so deprecated
// model names (404 NOT_FOUND) are automatically resolved to active models.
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
const DEFAULT_GEMINI_GENERATION_MODEL = "gemini-2.5-flash";

const GEMINI_EMBEDDING_PREFERENCES = [
  "gemini-embedding-001",
  "gemini-embedding-2",
  "gemini-embedding-2-preview",
  "embedding-001",
  "text-embedding-004",
];

const GEMINI_GENERATION_PREFERENCES = [
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-2.5-flash",
  "gemini-4-hydrogen",
  "gemini-2.5-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
];

// In-memory cache of working resolved models per API key fingerprint
let cachedGeminiModels: {
  keySuffix: string;
  embeddingModel?: string;
  generationModel?: string;
} | null = null;

function getKeySuffix(key: string): string {
  return key.slice(-6);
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

async function generateGeminiAnswer(
  prompt: string,
  apiKey: string,
  model: string,
  allowFallback = true,
): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

  if (!response.ok) {
    const err = await response.text();
    if (allowFallback && response.status === 404) {
      const nextModel = await resolveGeminiGenerationModel(apiKey, model);
      console.info(`[RAG] Generation model "${model}" tidak tersedia, beralih ke "${nextModel}"`);
      return generateGeminiAnswer(prompt, apiKey, nextModel, false);
    }
    throw new Error(`Gemini generation error: ${response.status} ${err}`);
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
