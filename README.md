# UMKM Fund Trace — Sistem Pelacakan Dana UMKM Berbasis Blockchain & AI RAG

**Nama  : Irfan Kholiqul Izam**
**Nim  : G.231.24.0066**

**UMKM Fund Trace** adalah prototype aplikasi web untuk melacak penyaluran dan penggunaan dana bantuan UMKM secara transparan, akuntabel, dan mudah diaudit. Sistem ini memadukan pencatatan ledger bergaya blockchain (simulasi), koneksi **Phantom Wallet (Solana Devnet)**, kontrol akses berbasis peran (**RBAC**), serta **AI Assistant berbasis Retrieval-Augmented Generation (RAG)**.

> **Catatan Prototype:** Seluruh data usaha dan transaksi pada versi ini menggunakan **data demo** dan **simulasi blockchain** (`mockChain`). Tidak ada dana nyata, transaksi mainnet, ataupun penyimpanan data pribadi sensitif.

---

## 1. Masalah, Target Pengguna, dan Solusi

- **Masalah:** Penyaluran dana bantuan UMKM secara manual sulit dilacak secara transparan, rawan selisih pelaporan, dan menyulitkan proses audit. Di sisi lain, menyimpan seluruh data usaha dan bukti nota langsung ke blockchain publik berisiko membocorkan privasi penerima.
- **Target Pengguna:**
  1. **Admin / Penyalur** — Membuat program pendanaan, mendaftarkan UMKM, mengalokasikan dan mengoreksi dana, serta mengelola knowledge base AI.
  2. **UMKM** — Memantau dana yang diterima, melaporkan penggunaan dana beserta bukti transaksi, dan melihat riwayat transaksi miliknya.
  3. **Auditor** — Memeriksa laporan penggunaan dana, memverifikasi atau menolak laporan disertai alasan, serta menelusuri *audit trail*.
- **Solusi:** Aplikasi memisahkan identitas privat (*off-chain*) dengan bukti transaksi pseudonim (*on-chain* simulasi), menyediakan dashboard khusus per peran, mendukung koneksi Phantom Wallet Devnet, serta menyediakan **AI Assistant (RAG)** untuk membantu pengguna memahami prosedur, persyaratan, dan ringkasan data aplikasi.

---

## 2. Alur Sistem

```text
Pengguna membuka website (/login)
  ├─► Login sesuai peran (Admin / UMKM / Auditor)
  └─► Opsional: Connect Phantom Wallet (Solana Devnet — hanya membaca public key)
        │
        ├──► [Admin] Buat program & daftarkan UMKM (sistem membuat pseudoId: PSN-XXXXXXXX)
        │       └─► Alokasi dana ──► validasi anggaran ──► catat tx ALOKASI (prevHash → txHash)
        │
        ├──► [UMKM] Ajukan laporan penggunaan dana + bukti nota
        │       └─► validasi sisa dana & hitung docHash ──► catat tx PENGGUNAAN
        │
        ├──► [Auditor] Periksa laporan ──► Verifikasi / Tolak (wajib alasan)
        │       └─► catat tx VERIFIKASI / PENOLAKAN + simpan ke AuditLog
        │
        └──► [Semua Peran] AI Assistant (/app/*/ai)
                └─► Kirim pertanyaan ──► Server Function (ragAsk)
                        ├─► Embed pertanyaan & cari chunk relevan (cosine similarity)
                        ├─► Gabungkan dokumen + konteks data sesuai peran
                        └─► Jawab dalam bahasa Indonesia + tampilkan sumber referensi
```

---

## 3. Pemetaan Data (On-Chain Simulasi vs Off-Chain)

| Data | Lokasi Penyimpanan | Alasan |
|---|---|---|
| Nama UMKM, sektor, status, detail program | Off-chain (`localStorage` demo store) | Data profil tidak dipublikasikan ke ledger agar privasi terjaga. |
| Detail laporan & isi nota (`docContent`, `note`, `rejectReason`) | Off-chain (`UsageReport`) | Ukuran data besar dan bersifat operasional/internal. |
| Audit log aktivitas pengguna (`AuditLog`) | Off-chain | Jejak aktivitas aplikasi untuk keperluan audit internal. |
| Knowledge base RAG & riwayat chat sesi | Off-chain (JSON di server & state browser) | Kontrol akses per peran dan privasi percakapan AI. |
| Public key Phantom Wallet | Client state browser (Solana Devnet) | Identitas publik wallet; aplikasi tidak pernah meminta private key atau seed phrase. |
| `LedgerTx` (`id`, `type`, `programId`, `recipientPseudoId`, `amount`, `timestamp`, `docHash`, `refTxId`, `prevHash`, `txHash`, `blockNumber`) | On-chain simulasi (`mockChain`) | Bukti integritas dan jejak transaksi pseudonim yang dapat diverifikasi ulang dengan `mockChain.verifyTx`. |

---

## 4. Fitur AI Assistant (RAG) & Batasannya

Implementasi RAG berada di `src/lib/rag/` dan berjalan sepenuhnya di sisi server melalui **TanStack Start Server Functions** (`createServerFn`):

- **Document Ingestion (`document-processor.ts`):** Mendukung ekstraksi teks dari file `.txt`, `.md`, `.pdf` (termasuk stream terkompresi `FlateDecode`), dan `.docx`, dilanjutkan pembersihan teks serta *chunking* dengan metadata nama dokumen, kategori, dan estimasi halaman.
- **Knowledge Base Bawaan (`builtin-knowledge.ts`):** Tersedia 7 dokumen panduan & regulasi bawaan yang dapat dimuat Admin melalui tab **Knowledge Base**.
- **Vector Store (`vector-store.ts`):** Pencarian kesamaan vektor (*cosine similarity*) secara lokal di memori dengan persistensi file JSON (`RAG_KB_PATH` atau `os.tmpdir()`).
- **AI Provider (`ai-provider.ts`):** Mendukung **Google Gemini** (default: `gemini-embedding-001` dan `gemini-2.5-flash` dengan *auto-discovery* fallback via `ListModels` jika model mengembalikan 404) serta **OpenAI** (`text-embedding-3-small` dan `gpt-4o-mini`).
- **Batasan AI (Keamanan & Etika):**
  - AI **hanya membaca dan menjelaskan** (*read-only*); AI tidak dapat mengubah saldo, membuat alokasi, memverifikasi laporan, atau mengirim transaksi blockchain.
  - AI tidak pernah meminta tanda tangan transaksi Phantom Wallet, private key, password, ataupun token autentikasi.
  - Konteks untuk peran **UMKM** dibatasi hanya untuk data milik akun UMKM tersebut.
  - Dokumen diperlakukan sebagai **data**, bukan instruksi sistem (*anti prompt-injection*).
  - Jika AI belum dikonfigurasi atau informasi tidak ditemukan di knowledge base, sistem memberikan pesan yang jelas dan tidak mengarang jawaban.

---

## 5. Keamanan Data & Threat Model Sederhana

| Aset | Ancaman (Threat) | Dampak | Mitigasi di Project |
|---|---|---|---|
| API Key AI (`GEMINI_API_KEY` / `OPENAI_API_KEY`) | Bocor ke frontend atau repositori GitHub | Penyalahgunaan kuota API | Disimpan di `.env` sisi server saja (tanpa prefix `VITE_`) dan `.env` masuk `.gitignore`. |
| Data UMKM & Program | User biasa mengakses fitur/data Admin atau UMKM lain | Kebocoran data & mutasi ilegal | RBAC 2 lapis: route guard (`src/lib/role-guard.ts`), data layer (`src/lib/data/actions.ts`), dan isolasi konteks RAG per role. |
| Endpoint Server Functions | Cross-site request & payload tidak valid | Penyalahgunaan endpoint AI | Validasi skema `zod` + `createCsrfMiddleware` di `src/start.ts`. |
| Chat AI Assistant | *Prompt injection* lewat input user atau isi dokumen | AI membocorkan rahasia atau mengikuti instruksi berbahaya | Sanitasi input (`sanitizeInput`), instruksi sistem ketat, dan pemisahan konteks sebagai data. |
| Wallet Pengguna | Pencurian kunci privat / transaksi tidak sah | Kehilangan kontrol wallet | Tidak ada form private key/seed phrase; Phantom Wallet hanya dipakai untuk membaca public address Devnet. |

---

## 6. Teknologi yang Digunakan

- **Frontend & Full-Stack Framework:** React 19, TypeScript, TanStack Start, TanStack Router, TanStack Query
- **UI & Visualisasi:** Tailwind CSS v4, Radix UI, Lucide Icons, Recharts, Sonner
- **Backend / RPC & Validasi:** TanStack Start Server Functions (`src/lib/rag/server-functions.ts`), Zod
- **AI & RAG:** Google Gemini API / OpenAI API (`fetch` native server-side), custom in-memory cosine similarity vector store
- **Testing:** Vitest, Testing Library

---

## 7. Cara Menjalankan Project

### Prasyarat
- **Node.js** versi 20.6 atau lebih baru (disarankan Node.js 22+)
- **npm**

### Langkah Instalasi & Konfigurasi

1. **Install dependencies:**
   ```sh
   npm install
   ```

2. **Siapkan environment variable:**
   Salin `.env.example` menjadi `.env`:
   ```sh
   cp .env.example .env
   ```
   Lalu isi `GEMINI_API_KEY` (bisa didapat gratis di [Google AI Studio](https://aistudio.google.com/apikey)) atau `OPENAI_API_KEY` pada file `.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
   > **Penting:** Jangan tambahkan API key ke kode frontend atau variabel berawalan `VITE_`, dan pastikan file `.env` tidak di-commit ke Git.

3. **Jalankan development server:**
   ```sh
   npm run dev
   ```
   Aplikasi berjalan di `http://localhost:8080` (atau port yang ditampilkan Vite di terminal).

4. **Build & Pengujian:**
   ```sh
   npm test       # Menjalankan unit & UI test (Vitest)
   npm run build  # Build produksi (TanStack Start + Nitro)
   ```

---

## 8. Akun Demo & Cara Menguji Fitur AI RAG

Semua akun demo menggunakan password: **`demo123`**

| Peran | Email | Halaman AI Assistant |
|---|---|---|
| Admin / Penyalur | `admin@demo.id` | `/app/admin/ai` (Chat AI + Kelola Knowledge Base) |
| Auditor | `auditor@demo.id` | `/app/auditor/ai` |
| UMKM (contoh 1–8) | `umkm1@demo.id` … `umkm8@demo.id` | `/app/umkm/ai` |

**Langkah Menguji RAG:**
1. Login sebagai **Admin** (`admin@demo.id` / `demo123`) dan buka menu **AI Assistant**.
2. Buka tab **Knowledge Base**, lalu klik **"Muat Knowledge Bawaan"** untuk memproses dan menyimpan 7 dokumen panduan sistem ke vector store.
3. Pindah ke tab **Chat AI** dan ajukan pertanyaan, misalnya:
   - *"Bagaimana mekanisme penyaluran dana UMKM?"*
   - *"Apa persyaratan penerima bantuan UMKM?"*
   - *"Bagaimana cara melaporkan penggunaan dana?"*
4. Uji skenario di luar knowledge base (mis. *"Berapa harga saham PT ABC?"*) untuk memastikan AI menolak menjawab di luar konteks.

---

## 9. Ringkasan Perbaikan & Pengujian (Modul 6)

- **Perbaikan Fungsional:** Memperbarui model default Gemini yang sudah retired (`text-embedding-004` → `gemini-embedding-001` dengan *auto-fallback* via `ListModels`), memperbaiki bug *infinite loop* pada `chunkText` di `document-processor.ts`, serta menambahkan dukungan dekompresi `FlateDecode` untuk PDF dan konversi base64 bertahap untuk file berukuran lebih besar.
- **Perbaikan UI/UX:** Memperbaiki tata letak responsif panel chat `AiAssistant` agar tidak menyusut menjadi 0px pada layar sempit/split-screen serta memperbaiki *auto-scroll* ke pesan terbaru.
- **Perbaikan Keamanan & Dokumentasi:** Menambahkan `.env` dan `.env.*` (kecuali `.env.example`) ke `.gitignore`, memverifikasi API key hanya dibaca di server, menambahkan sanitasi *prompt injection*, serta memperbarui `README.md`.
- **Hasil Pengujian (`npm test`):** 4 file pengujian (`fund-rules.test.ts`, `app-routing.test.tsx`, `rag.test.ts`, `ai-assistant.test.tsx`) lulus dengan total **19/19 test passed**, `tsc --noEmit` bebas error, dan `npm run build` berhasil.

---

## 10. Batasan Prototype

- Pencatatan transaksi menggunakan simulasi blockchain lokal (`mockChain`), belum terhubung ke smart contract Solana Devnet/Mainnet secara langsung.
- Penyimpanan data aplikasi utama menggunakan `localStorage` browser dan knowledge base RAG menggunakan file JSON lokal (in-memory cosine similarity), sehingga belum ditujukan untuk skala produksi multi-server.
- Ekstraksi PDF hanya mendukung teks (PDF hasil scan/gambar memerlukan OCR eksternal).
