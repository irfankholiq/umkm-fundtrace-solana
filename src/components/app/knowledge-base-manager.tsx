// Knowledge Base Management panel (Admin only).
// Allows uploading documents and managing the RAG knowledge base.

import {
  BookOpen,
  CheckCircle2,
  Database,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ragGetStatus,
  ragIngestFile,
  ragIngestText,
  ragListDocuments,
  ragRemoveDocument,
  ragSeedBuiltinKnowledge,
} from "@/lib/rag/server-functions";
import type { IngestionResult } from "@/lib/rag/types";
import { toast } from "sonner";

const CATEGORIES = [
  { value: "panduan", label: "Panduan" },
  { value: "regulasi", label: "Regulasi & Kebijakan" },
  { value: "laporan", label: "Laporan" },
  { value: "audit", label: "Audit" },
  { value: "program", label: "Program Bantuan" },
  { value: "teknis", label: "Teknis & Sistem" },
  { value: "umum", label: "Umum" },
];

interface AiStatus {
  configured: boolean;
  embeddingProvider: string;
  generationProvider: string;
  embeddingModel: string;
  generationModel: string;
  missingKeys: string[];
}

interface DocInfo {
  docName: string;
  docCategory: string;
  chunkCount: number;
}

interface KbStats {
  totalChunks: number;
  totalDocs: number;
  builtAt: string;
}

// ─── Status Banner ────────────────────────────────────────────────────────────

function AiStatusBanner({ status }: { status: AiStatus | null }) {
  if (!status) return null;
  if (status.configured) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm dark:border-green-900 dark:bg-green-950">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
        <div>
          <p className="font-medium text-green-800 dark:text-green-200">AI dikonfigurasi</p>
          <p className="text-xs text-green-700 dark:text-green-300">
            Embedding: {status.embeddingModel} · Generasi: {status.generationModel}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-900 dark:bg-orange-950">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-orange-800 dark:text-orange-200">AI belum dikonfigurasi</p>
          <p className="text-xs text-orange-700 dark:text-orange-300">
            Tambahkan API key ke file <code>.env</code> di root project:
          </p>
          <pre className="mt-1 rounded bg-orange-100 px-2 py-1 text-xs dark:bg-orange-900">
            {`GEMINI_API_KEY=your_key_here\n# atau\nOPENAI_API_KEY=your_key_here`}
          </pre>
          <p className="text-xs text-orange-700 dark:text-orange-300">
            Dapatkan Gemini API key gratis:{" "}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              aistudio.google.com/apikey
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function KnowledgeBaseManager() {
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [documents, setDocuments] = useState<DocInfo[]>([]);
  const [kbStats, setKbStats] = useState<KbStats | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // File upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState("umum");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Text input state
  const [textName, setTextName] = useState("");
  const [textCategory, setTextCategory] = useState("umum");
  const [textContent, setTextContent] = useState("");
  const [ingestingText, setIngestingText] = useState(false);

  // Seed state
  const [seeding, setSeeding] = useState(false);

  async function loadStatus() {
    setLoadingStatus(true);
    try {
      const [status, { documents: docs, stats }] = await Promise.all([
        ragGetStatus(),
        ragListDocuments(),
      ]);
      setAiStatus(status as AiStatus);
      setDocuments(docs as DocInfo[]);
      setKbStats(stats as KbStats);
    } catch (e) {
      toast.error("Gagal memuat status AI");
    } finally {
      setLoadingStatus(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleFileUpload() {
    if (!uploadFile) return;
    setUploading(true);
    try {
      const buffer = await uploadFile.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const base64 = btoa(binary);
      const result = await ragIngestFile({
        data: {
          fileName: uploadFile.name,
          fileContent: base64,
          docCategory: uploadCategory,
        },
      }) as IngestionResult;

      if (result.ok) {
        toast.success(`Berhasil menambahkan ${result.chunksAdded} chunk dari "${uploadFile.name}"`);
        setUploadFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        await loadStatus();
      } else {
        toast.error(`Gagal: ${result.error}`);
      }
    } catch (e) {
      toast.error("Terjadi kesalahan saat mengunggah file");
    } finally {
      setUploading(false);
    }
  }

  async function handleIngestText() {
    if (!textName.trim() || !textContent.trim()) return;
    setIngestingText(true);
    try {
      const result = await ragIngestText({
        data: {
          text: textContent,
          docName: textName.trim(),
          docCategory: textCategory,
        },
      }) as IngestionResult;

      if (result.ok) {
        toast.success(`Berhasil menambahkan ${result.chunksAdded} chunk dari "${textName}"`);
        setTextName("");
        setTextContent("");
        await loadStatus();
      } else {
        toast.error(`Gagal: ${result.error}`);
      }
    } catch (e) {
      toast.error("Terjadi kesalahan saat memproses teks");
    } finally {
      setIngestingText(false);
    }
  }

  async function handleRemoveDoc(docName: string) {
    try {
      const result = await ragRemoveDocument({ data: { docName } }) as { ok: boolean };
      if (result.ok) {
        toast.success(`Dokumen "${docName}" dihapus dari knowledge base`);
        await loadStatus();
      } else {
        toast.error("Dokumen tidak ditemukan");
      }
    } catch (e) {
      toast.error("Gagal menghapus dokumen");
    }
  }

  async function handleSeedBuiltin() {
    setSeeding(true);
    try {
      const result = await ragSeedBuiltinKnowledge() as IngestionResult;
      if (result.ok) {
        toast.success(`Berhasil menambahkan ${result.chunksAdded} chunk dari knowledge base bawaan`);
        await loadStatus();
      } else {
        toast.error(`Gagal: ${result.error}`);
      }
    } catch (e) {
      console.error("[KB] Seed error:", e);
      const detail = e instanceof Error && e.message ? `: ${e.message}` : "";
      toast.error(`Gagal menambahkan knowledge base bawaan${detail}`);
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* AI Status */}
      {loadingStatus ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memuat status AI...
        </div>
      ) : (
        <AiStatusBanner status={aiStatus} />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* KB Stats */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Database className="h-4 w-4" />
                Knowledge Base
              </CardTitle>
              <Button variant="ghost" size="icon" onClick={loadStatus} disabled={loadingStatus}>
                <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border bg-muted/50 p-3 text-center">
                <p className="text-2xl font-bold">{kbStats?.totalDocs ?? 0}</p>
                <p className="text-xs text-muted-foreground">Dokumen</p>
              </div>
              <div className="rounded-lg border bg-muted/50 p-3 text-center">
                <p className="text-2xl font-bold">{kbStats?.totalChunks ?? 0}</p>
                <p className="text-xs text-muted-foreground">Chunks</p>
              </div>
            </div>
            {kbStats?.builtAt && (
              <p className="text-xs text-muted-foreground">
                Terakhir diperbarui:{" "}
                {new Date(kbStats.builtAt).toLocaleString("id-ID")}
              </p>
            )}

            {/* Builtin knowledge seed button */}
            <div className="rounded-lg border border-dashed p-3">
              <p className="mb-2 text-xs text-muted-foreground">
                Muat knowledge base bawaan (panduan sistem, regulasi, prosedur):
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={handleSeedBuiltin}
                disabled={seeding || !aiStatus?.configured}
                className="w-full"
              >
                {seeding ? (
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BookOpen className="mr-2 h-3.5 w-3.5" />
                )}
                {seeding ? "Memproses..." : "Muat Knowledge Bawaan"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Document List */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4" />
              Dokumen Tersimpan
            </CardTitle>
          </CardHeader>
          <CardContent>
            {documents.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Belum ada dokumen. Upload atau muat knowledge base bawaan.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {documents.map((doc) => (
                  <div
                    key={doc.docName}
                    className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs"
                  >
                    <FileText className="h-3 w-3 shrink-0 text-muted-foreground" />
                    <span className="flex-1 truncate font-medium" title={doc.docName}>
                      {doc.docName}
                    </span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {doc.docCategory}
                    </Badge>
                    <span className="shrink-0 text-muted-foreground">{doc.chunkCount}c</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemoveDoc(doc.docName)}
                      title="Hapus dokumen"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upload File */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Upload className="h-4 w-4" />
            Unggah Dokumen
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Upload file dokumen untuk ditambahkan ke knowledge base. Format yang didukung: TXT, PDF, DOCX, MD.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs">File Dokumen</Label>
              <Input
                ref={fileInputRef}
                type="file"
                accept=".txt,.pdf,.docx,.md"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                disabled={!aiStatus?.configured || uploading}
                className="text-xs"
              />
              {uploadFile && (
                <p className="text-xs text-muted-foreground">
                  {uploadFile.name} ({(uploadFile.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Kategori</Label>
              <Select value={uploadCategory} onValueChange={setUploadCategory}>
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value} className="text-xs">
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            onClick={handleFileUpload}
            disabled={!uploadFile || !aiStatus?.configured || uploading}
            size="sm"
          >
            {uploading ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="mr-2 h-3.5 w-3.5" />
            )}
            {uploading ? "Memproses..." : "Proses & Simpan ke KB"}
          </Button>
        </CardContent>
      </Card>

      {/* Paste Text */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Tambah Teks Langsung</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Tempelkan teks dokumen langsung tanpa upload file.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs">Nama Dokumen</Label>
              <Input
                placeholder="mis. panduan-penyaluran-2026.txt"
                value={textName}
                onChange={(e) => setTextName(e.target.value)}
                disabled={!aiStatus?.configured || ingestingText}
                className="text-xs"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Kategori</Label>
              <Select value={textCategory} onValueChange={setTextCategory}>
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value} className="text-xs">
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Isi Dokumen</Label>
            <Textarea
              placeholder="Tempelkan isi dokumen di sini..."
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              disabled={!aiStatus?.configured || ingestingText}
              rows={6}
              className="text-xs"
            />
          </div>
          <Button
            onClick={handleIngestText}
            disabled={!textName.trim() || !textContent.trim() || !aiStatus?.configured || ingestingText}
            size="sm"
          >
            {ingestingText ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Database className="mr-2 h-3.5 w-3.5" />
            )}
            {ingestingText ? "Memproses..." : "Tambah ke Knowledge Base"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
