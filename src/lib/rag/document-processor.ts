// Document processing: text extraction, cleaning, chunking.
// Supports plain text (.txt) and simple PDF extraction (text-only PDFs).
// DOCX support via basic XML extraction (no binary dependencies needed).
// Server-only module.

import type { DocChunk } from "./types";

/** Split text into overlapping chunks for embedding. */
export function chunkText(
  text: string,
  options: {
    maxLength?: number; // characters per chunk
    overlap?: number; // characters of overlap
    minLength?: number; // skip chunks shorter than this
  } = {},
): string[] {
  const { maxLength = 800, overlap = 150, minLength = 50 } = options;
  const cleaned = cleanText(text);
  if (cleaned.length <= maxLength) return cleaned.length >= minLength ? [cleaned] : [];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = start + maxLength;

    // Try to break at a paragraph or sentence boundary without shrinking below overlap
    if (end < cleaned.length) {
      const minBreak = start + Math.max(minLength, overlap + 1, Math.floor(maxLength / 2));
      const paraBreak = cleaned.lastIndexOf("\n\n", end);
      const sentBreak = cleaned.lastIndexOf(". ", end);
      const breakAt = paraBreak >= minBreak ? paraBreak : sentBreak;
      if (breakAt >= minBreak) end = breakAt + 1;
    }

    const chunk = cleaned.slice(start, end).trim();
    if (chunk.length >= minLength) {
      chunks.push(chunk);
    }

    if (end >= cleaned.length) break;

    const nextStart = end - overlap;
    start = nextStart > start ? nextStart : end;
  }

  return chunks;
}

/** Clean and normalize text for embedding. */
export function cleanText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ ]{3,}/g, "  ") // collapse excess spaces
    .replace(/\n{4,}/g, "\n\n\n") // max 3 consecutive newlines
    .replace(/[^\x20-\x7E\u00A0-\uFFFF\n]/g, " ") // remove control chars
    .trim();
}

/** Extract text from a TXT file content (buffer or string). */
export function extractTxt(content: string | Buffer): string {
  const str = Buffer.isBuffer(content) ? content.toString("utf-8") : content;
  return cleanText(str);
}

/**
 * Extract text from a PDF file (text-only PDFs).
 * This is a lightweight fallback parser for simple PDFs without binary dependencies.
 * For complex PDFs with images/tables, the text may be incomplete.
 */
export async function extractPdf(buffer: Buffer): Promise<string> {
  try {
    const str = buffer.toString("latin1");
    const textParts: string[] = [];
    const { inflateSync } = await import("node:zlib");

    const extractFromPdfChunk = (source: string) => {
      const btEtRegex = /BT([\s\S]*?)ET/g;
      let match;
      while ((match = btEtRegex.exec(source)) !== null) {
        const block = match[1]!;
        const stringRegex = /\(([^)\\]*(?:\\.[^)\\]*)*)\)/g;
        let sm;
        while ((sm = stringRegex.exec(block)) !== null) {
          const decoded = decodePdfString(sm[1]!);
          if (decoded.trim()) textParts.push(decoded);
        }
      }
    };

    // 1. Scan uncompressed BT...ET blocks directly
    extractFromPdfChunk(str);

    // 2. Scan FlateDecode / compressed streams
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let streamMatch;
    while ((streamMatch = streamRegex.exec(str)) !== null) {
      const rawContent = streamMatch[1]!;
      try {
        const rawBytes = Buffer.from(rawContent, "latin1");
        const inflated = inflateSync(rawBytes).toString("latin1");
        extractFromPdfChunk(inflated);
      } catch {
        // Not a zlib stream or not FlateDecode — ignore
      }
    }

    // 3. Fallback: printable ASCII inside raw streams if BT/ET found nothing
    if (textParts.length === 0) {
      streamRegex.lastIndex = 0;
      while ((streamMatch = streamRegex.exec(str)) !== null) {
        const content = streamMatch[1]!;
        const printable = content.replace(/[^\x20-\x7E\n]/g, " ").trim();
        if (printable.length > 20) textParts.push(printable);
      }
    }

    const result = textParts.join(" ").replace(/\s+/g, " ").trim();
    return result.length > 0
      ? cleanText(result)
      : "[Peringatan: Tidak dapat mengekstrak teks dari PDF ini. PDF mungkin berbasis gambar atau terenkripsi.]";
  } catch {
    return "[Error: Gagal membaca file PDF.]";
  }
}

function decodePdfString(raw: string): string {
  // Handle basic PDF string escaping
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

/**
 * Extract text from DOCX (Office Open XML format).
 * DOCX is a ZIP file; we extract word/document.xml and strip tags.
 */
export async function extractDocx(buffer: Buffer): Promise<string> {
  try {
    // Use Node.js built-in zlib + simple XML parsing (no npm deps)
    // DOCX is a ZIP; we look for the word/document.xml content
    const { createUnzip } = await import("node:zlib");
    const { Readable } = await import("node:stream");

    // Simple ZIP parser to find word/document.xml
    const xmlContent = await extractFromZip(buffer, "word/document.xml");
    if (!xmlContent) {
      return "[Peringatan: Tidak dapat membaca file DOCX — format tidak dikenali.]";
    }

    // Strip XML tags and extract text
    const text = xmlContent
      .replace(/<w:br[^>]*\/>/gi, "\n") // line breaks
      .replace(/<\/w:p>/gi, "\n") // paragraph ends
      .replace(/<[^>]+>/g, "") // all tags
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    return cleanText(text);
  } catch (e) {
    return "[Error: Gagal membaca file DOCX.]";
  }
}

/** Minimal ZIP file parser to extract a single entry by filename. */
async function extractFromZip(buffer: Buffer, targetFile: string): Promise<string | null> {
  try {
    // ZIP local file header signature: PK\x03\x04
    const sig = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    let offset = 0;

    while (offset < buffer.length - 30) {
      const idx = buffer.indexOf(sig, offset);
      if (idx === -1) break;

      const compression = buffer.readUInt16LE(idx + 8);
      const compressedSize = buffer.readUInt32LE(idx + 18);
      const fileNameLength = buffer.readUInt16LE(idx + 26);
      const extraLength = buffer.readUInt16LE(idx + 28);
      const fileNameStart = idx + 30;
      const fileName = buffer.toString("utf8", fileNameStart, fileNameStart + fileNameLength);
      const dataStart = fileNameStart + fileNameLength + extraLength;
      const dataEnd = dataStart + compressedSize;

      if (fileName === targetFile && dataEnd <= buffer.length) {
        const compressed = buffer.slice(dataStart, dataEnd);
        if (compression === 0) {
          // STORED (no compression)
          return compressed.toString("utf-8");
        } else if (compression === 8) {
          // DEFLATE
          const { inflateRaw } = await import("node:zlib");
          return new Promise((resolve, reject) => {
            inflateRaw(compressed, (err, result) => {
              if (err) reject(err);
              else resolve(result.toString("utf-8"));
            });
          });
        }
      }

      offset = idx + 4;
    }
    return null;
  } catch {
    return null;
  }
}

/** Build DocChunk array from extracted text. */
export function buildChunks(
  text: string,
  docName: string,
  docCategory: string,
  startPage = 1,
): DocChunk[] {
  const textChunks = chunkText(text);
  return textChunks.map((chunkText, i) => ({
    id: `${docName}::chunk-${i}`,
    docName,
    docCategory,
    page: startPage + Math.floor(i / 3), // rough page estimate (3 chunks/page)
    text: chunkText,
  }));
}

/** Determine category from file name or explicit override. */
export function inferCategory(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.includes("panduan") || lower.includes("petunjuk") || lower.includes("manual"))
    return "panduan";
  if (lower.includes("regulasi") || lower.includes("peraturan") || lower.includes("kebijakan"))
    return "regulasi";
  if (lower.includes("laporan") || lower.includes("report")) return "laporan";
  if (lower.includes("audit")) return "audit";
  if (lower.includes("program") || lower.includes("bantuan")) return "program";
  if (lower.includes("umkm")) return "umkm";
  if (lower.includes("teknis") || lower.includes("sistem") || lower.includes("blockchain"))
    return "teknis";
  return "umum";
}
