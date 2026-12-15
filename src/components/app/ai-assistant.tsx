// AI Assistant chat component for UMKM Fund Trace.
// Uses RAG server functions to retrieve context-aware answers.
// Role-aware: filters context data based on current user role.

import { Bot, ChevronDown, ChevronUp, Database, FileText, Loader2, Send, Sparkles, X, AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useAccount, useDb } from "@/lib/data/store";
import { ragAsk } from "@/lib/rag/server-functions";
import type { AppContextData, RagAnswer, SourceRef } from "@/lib/rag/types";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceRef[] | undefined;
  hasContext?: boolean | undefined;
  error?: string | undefined;
  timestamp: Date;
}

// ─── Suggested Questions ─────────────────────────────────────────────────────

const SUGGESTED_QUESTIONS: Record<string, string[]> = {
  admin: [
    "Bagaimana cara membuat program pendanaan baru?",
    "Bagaimana mekanisme penyaluran dana UMKM?",
    "Bagaimana cara mengalokasikan dana kepada UMKM?",
    "Apa saja jenis transaksi blockchain dalam sistem?",
    "Bagaimana cara melakukan koreksi alokasi dana?",
  ],
  umkm: [
    "Bagaimana cara melaporkan penggunaan dana?",
    "Apa persyaratan penerima bantuan UMKM?",
    "Kategori pengeluaran apa saja yang diizinkan?",
    "Bagaimana proses verifikasi laporan saya?",
    "Apa yang harus dilakukan jika laporan ditolak?",
  ],
  auditor: [
    "Bagaimana proses verifikasi laporan penggunaan dana?",
    "Apa kriteria laporan yang layak diverifikasi?",
    "Bagaimana cara mengakses audit trail?",
    "Apa saja tindakan yang tercatat dalam sistem?",
    "Bagaimana cara memeriksa riwayat transaksi blockchain?",
  ],
};

// ─── Context Builder ─────────────────────────────────────────────────────────

function buildContextData(
  role: "admin" | "umkm" | "auditor",
  db: ReturnType<typeof useDb>,
  umkmId?: string,
): AppContextData {
  if (role === "umkm" && umkmId) {
    // UMKM: only their own data
    const umkm = db.umkms.find((u) => u.id === umkmId);
    const program = umkm ? db.programs.find((p) => p.id === umkm.programId) : undefined;
    const myAllocs = db.allocations.filter((a) => a.umkmId === umkmId);
    const myAllocTxIds = new Set(myAllocs.map((a) => a.txId));
    const myTxs = db.ledger.filter(
      (tx) => myAllocTxIds.has(tx.id) || (umkm && tx.recipientPseudoId === umkm.pseudoId),
    );
    const myReports = db.reports.filter((r) => r.umkmId === umkmId);

    const totalAllocated = myTxs
      .filter((t) => t.type === "ALOKASI")
      .reduce((s, t) => s + t.amount, 0);
    const totalUsed = myReports.reduce((s, r) => s + r.amount, 0);
    const totalVerified = myReports
      .filter((r) => r.status === "Terverifikasi")
      .reduce((s, r) => s + r.amount, 0);

    return {
      ...(umkm
        ? {
            umkmInfo: {
              id: umkm.id,
              name: umkm.name,
              sector: umkm.sector,
              status: umkm.status,
              programName: program?.name ?? "Tidak diketahui",
              totalAllocated,
              totalUsed,
              totalVerified,
            },
          }
        : {}),
      recentTransactions: myTxs.slice(-5).map((tx) => ({
        id: tx.id,
        type: tx.type,
        amount: tx.amount,
        timestamp: tx.timestamp,
        programId: tx.programId,
        source: tx.source,
        txHash: tx.txHash,
        ...(tx.explorerUrl ? { explorerUrl: tx.explorerUrl } : {}),
      })),
      recentReports: myReports.slice(-5).map((r) => ({
        id: r.id,
        category: r.category,
        amount: r.amount,
        status: r.status,
        date: r.date,
      })),
    };
  }

  if (role === "admin") {
    // Admin: summary of all programs + recent transactions
    return {
      programs: db.programs.slice(0, 5).map((p) => ({
        id: p.id,
        name: p.name,
        budget: p.budget,
        status: p.status,
        description: p.description,
      })),
      recentTransactions: db.ledger.slice(-10).map((tx) => ({
        id: tx.id,
        type: tx.type,
        amount: tx.amount,
        timestamp: tx.timestamp,
        programId: tx.programId,
        source: tx.source,
        txHash: tx.txHash,
        ...(tx.explorerUrl ? { explorerUrl: tx.explorerUrl } : {}),
      })),
      recentReports: db.reports.slice(-5).map((r) => ({
        id: r.id,
        category: r.category,
        amount: r.amount,
        status: r.status,
        date: r.date,
      })),
    };
  }

  if (role === "auditor") {
    // Auditor: summary programs + pending reports
    const pendingReports = db.reports.filter((r) => r.status === "Menunggu");
    return {
      programs: db.programs.slice(0, 5).map((p) => ({
        id: p.id,
        name: p.name,
        budget: p.budget,
        status: p.status,
        description: p.description,
      })),
      recentReports: [...pendingReports, ...db.reports.filter((r) => r.status !== "Menunggu")]
        .slice(0, 10)
        .map((r) => ({
          id: r.id,
          category: r.category,
          amount: r.amount,
          status: r.status,
          date: r.date,
        })),
    };
  }

  return {};
}

// ─── Source Reference Component ──────────────────────────────────────────────

function SourceCard({ source }: { source: SourceRef }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="rounded-md border bg-muted/50 p-2 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium">
          <FileText className="h-3 w-3 shrink-0 text-primary" />
          <span className="truncate">{source.docName}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Badge variant="outline" className="h-4 px-1 text-[10px]">
            {source.docCategory}
          </Badge>
          {source.page && (
            <Badge variant="outline" className="h-4 px-1 text-[10px]">
              Hal. {source.page}
            </Badge>
          )}
          <Badge variant="secondary" className="h-4 px-1 text-[10px]">
            {Math.round(source.score * 100)}%
          </Badge>
        </div>
      </div>
      {source.excerpt && (
        <>
          <button
            className="mt-1 flex items-center gap-1 text-muted-foreground hover:text-foreground"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            <span>{expanded ? "Sembunyikan" : "Lihat kutipan"}</span>
          </button>
          {expanded && (
            <p className="mt-1 italic text-muted-foreground">"{source.excerpt}"</p>
          )}
        </>
      )}
    </div>
  );
}

// ─── Message Component ────────────────────────────────────────────────────────

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  const [showSources, setShowSources] = useState(false);

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          isUser ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"
        }`}
      >
        {isUser ? "U" : <Bot className="h-4 w-4" />}
      </div>

      {/* Bubble */}
      <div className={`max-w-[80%] space-y-1 ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "rounded-tr-sm bg-primary text-primary-foreground"
              : "rounded-tl-sm border bg-card"
          }`}
        >
          {/* Handle error state */}
          {message.error && !isUser && (
            <div className="mb-2 flex items-center gap-1.5 text-xs text-warning">
              <AlertTriangle className="h-3 w-3" />
              <span>
                {message.error === "AI_NOT_CONFIGURED"
                  ? "AI belum dikonfigurasi"
                  : "Terjadi kesalahan"}
              </span>
            </div>
          )}

          {/* Message content — render as paragraphs */}
          {message.content.split("\n").map((line, i) => (
            <p key={i} className={line === "" ? "mt-2" : ""}>
              {line}
            </p>
          ))}
        </div>

        {/* Sources */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="pl-1">
            <button
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setShowSources((v) => !v)}
            >
              <Database className="h-3 w-3" />
              <span>
                {showSources ? "Sembunyikan" : "Lihat"} {message.sources.length} sumber referensi
              </span>
              {showSources ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
            {showSources && (
              <div className="mt-1.5 space-y-1">
                {message.sources.map((src, i) => (
                  <SourceCard key={i} source={src} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Not found in KB note */}
        {!isUser && message.hasContext === false && !message.error && (
          <p className="pl-1 text-xs text-muted-foreground">
            ℹ️ Informasi relevan tidak ditemukan di knowledge base.
          </p>
        )}

        {/* Timestamp */}
        <p className={`px-1 text-[10px] text-muted-foreground ${isUser ? "text-right" : ""}`}>
          {message.timestamp.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function AiAssistant() {
  const account = useAccount();
  const db = useDb();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatPanelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const role = account?.role ?? "umkm";
  const suggestions = SUGGESTED_QUESTIONS[role] ?? [];

  // Scroll to bottom when messages or loading state change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Welcome message
  useEffect(() => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          `Halo! Saya AI Assistant UMKM Fund Trace. Saya dapat membantu Anda memahami sistem, prosedur, dan kebijakan terkait pengelolaan dana UMKM.\n\nSilakan ajukan pertanyaan Anda, atau pilih salah satu pertanyaan yang disarankan di bawah.`,
        hasContext: true,
        timestamp: new Date(),
      },
    ]);
  }, []);

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return;

    chatPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });

    const userMsg: Message = {
      id: `msg-${Date.now()}-user`,
      role: "user",
      content: text.trim(),
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const contextData = buildContextData(role, db, account?.umkmId);

      const result: RagAnswer = await ragAsk({
        data: {
          question: text.trim(),
          role,
          umkmId: account?.umkmId,
          contextData,
        },
      });

      const assistantMsg: Message = {
        id: `msg-${Date.now()}-assistant`,
        role: "assistant",
        content: result.answer,
        sources: result.sources,
        hasContext: result.hasContext,
        error: result.error,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (error) {
      console.error("[AI Assistant] ragAsk error:", error);
      const detail = error instanceof Error && error.message ? `\n(${error.message})` : "";
      const assistantMsg: Message = {
        id: `msg-${Date.now()}-error`,
        role: "assistant",
        content:
          `Maaf, terjadi kesalahan saat menghubungi AI. Pastikan konfigurasi AI sudah benar dan coba lagi.${detail}`,
        hasContext: false,
        error: "NETWORK_ERROR",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  function clearChat() {
    setMessages([
      {
        id: "welcome-reset",
        role: "assistant",
        content: "Riwayat percakapan telah dihapus. Silakan ajukan pertanyaan baru.",
        hasContext: true,
        timestamp: new Date(),
      },
    ]);
  }

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100vh-13rem)] lg:min-h-[520px] lg:flex-row">
      {/* Chat Panel */}
      <div
        ref={chatPanelRef}
        className="flex h-[520px] shrink-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm lg:h-auto lg:min-h-0 lg:flex-1"
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b bg-card/95 p-4 backdrop-blur">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-semibold">AI Assistant</h2>
            <p className="text-xs text-muted-foreground">Berbasis RAG (Retrieval-Augmented Generation)</p>
          </div>
          <Button variant="ghost" size="icon" onClick={clearChat} title="Hapus riwayat">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="space-y-4">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {loading && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="rounded-xl rounded-tl-sm border bg-card px-4 py-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>AI sedang memproses...</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Input */}
        <div className="border-t p-4">
          <div className="flex gap-2">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ketik pertanyaan Anda... (Enter untuk kirim, Shift+Enter untuk baris baru)"
              className="min-h-11 max-h-32 resize-none"
              disabled={loading}
              rows={1}
            />
            <Button
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || loading}
              size="icon"
              className="shrink-0"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="mt-1.5 text-[10px] text-muted-foreground">
            AI menggunakan RAG untuk mencari informasi dari knowledge base. Jawaban berdasarkan dokumen dan data yang tersedia.
          </p>
        </div>
      </div>

      {/* Sidebar: Suggestions */}
      <div className="w-full space-y-4 lg:w-72 lg:shrink-0 lg:overflow-y-auto">
        {/* Suggested Questions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Pertanyaan yang Disarankan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 pb-4">
            {suggestions.map((q, i) => (
              <button
                key={i}
                onClick={() => sendMessage(q)}
                disabled={loading}
                className="w-full rounded-lg border bg-muted/50 px-3 py-2 text-left text-xs text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Info Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Tentang AI Assistant</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-4 text-xs text-muted-foreground">
            <p>
              AI menggunakan pendekatan <b>RAG</b> (Retrieval-Augmented Generation) untuk memberikan jawaban berdasarkan:
            </p>
            <ul className="space-y-1 pl-3">
              <li>• Dokumen knowledge base sistem</li>
              <li>• Data aplikasi yang tersedia</li>
              <li>• Panduan dan regulasi yang diunggah</li>
            </ul>
            <p className="text-[10px] mt-2 p-2 rounded border border-dashed">
              AI tidak dapat mengubah data, membuat transaksi, atau mengakses data pengguna lain.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
