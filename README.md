# UMKM Fund Trace — Sistem Pelacakan Dana UMKM Berbasis Blockchain & AI RAG

**Nama:** Irfan Kholiqul Izam  
**NIM:** G.231.24.0066

**UMKM Fund Trace** adalah prototype aplikasi web untuk melacak penyaluran dan penggunaan dana bantuan UMKM secara transparan, akuntabel, dan mudah diaudit. Sistem ini memadukan pencatatan ledger bergaya blockchain, integrasi **Solana Devnet melalui Phantom Wallet**, kontrol akses berbasis peran (**RBAC**), serta **AI Assistant berbasis Retrieval-Augmented Generation (RAG)**.


Aplikasi menyediakan dua mode pencatatan blockchain:
- **SIMULASI (`mockChain`)** — pencatatan transaksi menggunakan blockchain simulasi lokal.
- **SOLANA_DEVNET** — pencatatan transaksi secara nyata ke jaringan Solana Devnet menggunakan SPL Memo Program dan tanda tangan Phantom Wallet.

> **Catatan Prototype:** Aplikasi ini menggunakan data demo dan jaringan Solana Devnet untuk pengujian. Transaksi Devnet bukan transaksi keuangan nyata dan tidak menggunakan SOL Mainnet. Data identitas UMKM dan dokumen transaksi tetap disimpan secara off-chain. Hanya metadata pseudonim dan hash dokumen yang dicatat ke blockchain.

---

## 1. Masalah, Target Pengguna, dan Solusi

- **Masalah:** Penyaluran dana bantuan UMKM secara manual sulit dilacak secara transparan, rawan selisih pelaporan, dan menyulitkan proses audit. Di sisi lain, menyimpan seluruh data usaha dan bukti nota langsung ke blockchain publik berisiko membocorkan privasi penerima.

- **Target Pengguna:**
  1. **Admin / Penyalur** — Membuat program pendanaan, mendaftarkan UMKM, mengalokasikan dan mengoreksi dana, serta mengelola knowledge base AI.
  2. **UMKM** — Memantau dana yang diterima, melaporkan penggunaan dana beserta bukti transaksi, dan melihat riwayat transaksi miliknya.
  3. **Auditor** — Memeriksa laporan penggunaan dana, memverifikasi atau menolak laporan disertai alasan, serta menelusuri audit trail.

- **Solusi:** Aplikasi memisahkan identitas privat (off-chain) dengan bukti transaksi pseudonim (on-chain), menyediakan dashboard khusus per peran, mendukung koneksi Phantom Wallet, mencatat transaksi ke Solana Devnet, serta menyediakan AI Assistant (RAG) untuk membantu pengguna memahami prosedur, persyaratan, dan ringkasan data aplikasi.

---

## 2. Alur Sistem

```text
Pengguna membuka website (/login)
 ├─► Login sesuai peran (Admin / UMKM / Auditor)
 ├─► Opsional: Connect Phantom Wallet
 │      └─► Menghubungkan wallet ke Solana Devnet
 │
 ├──► [Admin] Buat program & daftarkan UMKM
 │       └─► Sistem membuat pseudoId
 │           (PSN-XXXXXXXX)
 │
 │       └─► Alokasi / Koreksi dana
 │           ├─► Validasi anggaran
 │           ├─► Persiapan transaksi
 │           ├─► Pilih mode pencatatan
 │           │    ├─► SIMULASI (mockChain)
 │           │    └─► SOLANA_DEVNET (Phantom)
 │           └─► Simpan hash transaksi
 │
 ├──► [UMKM] Ajukan laporan penggunaan dana
 │       ├─► Upload bukti nota
 │       ├─► Validasi sisa dana
 │       ├─► Hitung docHash
 │       └─► Catat transaksi PENGGUNAAN
 │           melalui mockChain / Solana Devnet
 │
 ├──► [Auditor] Periksa laporan
 │       ├─► Verifikasi / Tolak laporan
 │       ├─► Wajib memberikan alasan jika menolak
 │       └─► Catat transaksi VERIFIKASI / PENOLAKAN
 │
 └──► [Semua Peran] AI Assistant (/app/*/ai)
         └─► Kirim pertanyaan
             └─► Server Function (ragAsk)
                 ├─► Embed pertanyaan
                 ├─► Cari chunk relevan
                 ├─► Gabungkan dokumen dan konteks data
                 └─► Jawab dalam bahasa Indonesia
                     beserta sumber referensi
```

**Alur pencatatan blockchain:**

1. Pengguna memilih mode pencatatan transaksi.
2. Sistem mempersiapkan metadata transaksi pseudonim.
3. Jika menggunakan Solana Devnet, aplikasi meminta persetujuan tanda tangan melalui Phantom Wallet.
4. Phantom menandatangani dan mengirim transaksi ke jaringan Devnet.
5. Sistem menunggu konfirmasi transaksi melalui Solana RPC.
6. Setelah berhasil, sistem memperoleh transaction signature, slot, dan URL Solana Explorer.
7. Transaksi dapat diperiksa kembali melalui fitur verifikasi Solana Devnet.

---

## 3. Pemetaan Data (On-Chain vs Off-Chain)

Sistem menggunakan pendekatan pemisahan data untuk menjaga privasi penerima bantuan.

| Data | Lokasi Penyimpanan | Keterangan |
|---|---|---|
| Nama UMKM, sektor, status, detail program | Off-chain (`localStorage` demo store) | Identitas dan profil usaha tidak dipublikasikan ke blockchain. |
| Detail laporan dan isi nota (`docContent`, `note`, `rejectReason`) | Off-chain (`UsageReport`) | Data operasional dan dokumen internal. |
| Audit log aktivitas pengguna (`AuditLog`) | Off-chain | Jejak aktivitas untuk audit internal aplikasi. |
| Knowledge base RAG dan riwayat chat | Off-chain | Dokumen JSON dan state browser. |
| Public key Phantom Wallet | Client state browser | Identitas publik wallet. |
| Ledger transaksi simulasi | `mockChain` | Digunakan pada mode SIMULASI. |
| Metadata transaksi Solana | Solana Devnet (SPL Memo) | Metadata pseudonim yang tercatat pada jaringan blockchain. |
| Transaction signature dan Explorer URL | Data transaksi aplikasi | Referensi untuk menelusuri transaksi di Solana Explorer. |

### Metadata yang Dicatat ke Solana Devnet

Transaksi Solana Devnet menggunakan SPL Memo Program untuk mencatat metadata pseudonim.

Field yang dikirimkan:

| Field | Keterangan |
|---|---|
| `id` | ID transaksi |
| `type` | Jenis transaksi |
| `programId` | ID program bantuan |
| `pseudoId` | Identitas pseudonim UMKM |
| `amount` | Nominal transaksi |
| `ts` | Timestamp transaksi |
| `docHash` | Hash dokumen pendukung |
| `refTxId` | Referensi transaksi terkait |

**Prinsip privasi:**
- Nama UMKM tidak dicatat ke blockchain.
- Isi dokumen dan foto nota tidak dicatat ke blockchain.
- Alasan penolakan dan informasi pribadi tetap disimpan off-chain.
- Hash dokumen digunakan sebagai representasi digital untuk pemeriksaan integritas.
- Metadata transaksi tidak memuat private key, seed phrase, maupun password pengguna.

Dengan pendekatan ini, blockchain berfungsi sebagai lapisan pencatatan bukti transaksi, sedangkan data operasional dan identitas tetap dikelola aplikasi.

---

## 4. Integrasi Solana Devnet & Phantom Wallet

Integrasi blockchain berada pada `src/lib/solana.ts` dan terhubung dengan data layer serta komponen UI aplikasi.

### 4.1. Solana Devnet Integration

Menggunakan package `@solana/web3.js` (`^3.2.1`) untuk berinteraksi dengan jaringan Solana Devnet.

Fungsi utama:

- **`recordOnSolanaDevnet`**
  - Menyusun instruksi transaksi SPL Memo.
  - Mengirim metadata pseudonim tanpa identitas UMKM atau isi dokumen.
  - Meminta tanda tangan transaksi melalui Phantom Wallet (`signAndSendTransaction`).
  - Melakukan polling konfirmasi melalui HTTP RPC menggunakan `getSignatureStatuses`.
  - Mengambil transaction signature, nomor slot, dan URL Solana Explorer.

- **`verifySolanaDevnetTx`**
  - Memeriksa transaksi langsung melalui RPC Solana Devnet (`getTransaction`).
  - Memeriksa keberadaan dan kecocokan log Memo transaksi.

- **`getDevnetBalance`**
  - Memeriksa saldo SOL pada wallet Devnet.

- **`requestDevnetAirdrop`**
  - Meminta airdrop sebesar 1 SOL Devnet untuk kebutuhan pengujian dan biaya transaksi.

### 4.2. Phantom Wallet

Phantom Wallet digunakan sebagai wallet untuk memberikan persetujuan dan tanda tangan transaksi blockchain.

Fitur yang tersedia:
- Connect Wallet dan Disconnect.
- Menampilkan alamat wallet yang terhubung.
- Menampilkan saldo SOL Devnet.
- Airdrop 1 SOL Devnet.
- Membuka alamat wallet di Solana Explorer.
- Meminta persetujuan transaksi melalui popup Phantom.

Aplikasi tidak pernah meminta atau menyimpan private key maupun seed phrase pengguna.

### 4.3. Blockchain Adapter dan Data Layer

Pembaruan pada beberapa file:

- `types.ts`: Menambahkan properti `source: "SIMULASI" | "SOLANA_DEVNET"`, `signer`, dan `explorerUrl` pada `LedgerTx`.
- `blockchain.ts`: Memperbarui konfigurasi jaringan Solana Devnet dan SPL Memo Program.
- `actions.ts` dan `store.ts`: Menambahkan fungsi `prepare*Tx` dan aksi asynchronous:
  - `allocateOnChain`
  - `correctOnChain`
  - `submitUsageOnChain`
  - `reviewOnChain`

Fungsi simulasi sebelumnya tetap dipertahankan sehingga kedua mode pencatatan dapat digunakan tanpa menghilangkan fungsionalitas lama.

### 4.4. Integrasi UI

Komponen dan halaman yang diperbarui:

- `wallet-button.tsx`: Informasi wallet, saldo SOL Devnet, Airdrop 1 SOL, dan tautan Explorer.
- `ui-bits.tsx`: Komponen `ChainBadge` dan `ChainModeSwitch`.
- `tx-explorer.tsx`: Tautan hash transaksi ke Solana Explorer Devnet.
- `app.admin.distribution.tsx`: Pencatatan transaksi alokasi dana.
- `app.umkm.usage.tsx`: Pencatatan transaksi penggunaan dana.
- `app.auditor.verify.$id.tsx`: Pencatatan transaksi verifikasi auditor.
- `app.tx.$id.tsx`: Verifikasi transaksi di Solana Devnet dan pencarian di Solana Explorer.
- `app.admin.settings.tsx`: Pengaturan mode blockchain.

Informasi sumber transaksi (`SIMULASI` atau `SOLANA_DEVNET`) dan `txHash` juga diteruskan ke konteks AI Assistant.

---

## 5. Fitur AI Assistant (RAG) & Batasannya

Implementasi RAG berada di `src/lib/rag/` dan berjalan di sisi server melalui **TanStack Start Server Functions** (`createServerFn`).

- **Document Ingestion (`document-processor.ts`):** Mendukung ekstraksi teks dari `.txt`, `.md`, `.pdf` (termasuk stream terkompresi `FlateDecode`), dan `.docx`, dilanjutkan pembersihan teks serta chunking dengan metadata nama dokumen, kategori, dan estimasi halaman.

- **Knowledge Base Bawaan (`builtin-knowledge.ts`):** Tersedia 7 dokumen panduan dan regulasi bawaan yang dapat dimuat Admin melalui tab Knowledge Base.

- **Vector Store (`vector-store.ts`):** Pencarian kesamaan vektor menggunakan cosine similarity secara lokal di memori dengan persistensi file JSON (`RAG_KB_PATH` atau `os.tmpdir()`).

- **AI Provider (`ai-provider.ts`):** Mendukung:
  - Google Gemini: `gemini-embedding-001` dan `gemini-2.5-flash`, dengan auto-discovery fallback melalui `ListModels`.
  - OpenAI: `text-embedding-3-small` dan `gpt-4o-mini`.

- **Konteks Blockchain:** AI Assistant dapat menerima informasi sumber transaksi (`SIMULASI` atau `SOLANA_DEVNET`) dan transaction hash untuk membantu menjelaskan riwayat transaksi.

### Batasan AI (Keamanan & Etika)

- AI hanya membaca dan menjelaskan (read-only).
- AI tidak dapat mengubah saldo, membuat alokasi, memverifikasi laporan, atau mengirim transaksi blockchain.
- AI tidak meminta tanda tangan transaksi Phantom Wallet, private key, password, ataupun token autentikasi.
- Konteks peran UMKM dibatasi hanya untuk data milik akun UMKM tersebut.
- Dokumen diperlakukan sebagai data, bukan instruksi sistem (anti prompt-injection).
- Jika AI belum dikonfigurasi atau informasi tidak ditemukan di knowledge base, sistem memberikan pesan yang jelas dan tidak mengarang jawaban.

---

## 6. Keamanan Data & Threat Model Sederhana

| Aset | Ancaman (Threat) | Mitigasi |
|---|---|---|
| API Key AI | Bocor ke frontend atau repositori GitHub | Disimpan pada `.env` sisi server dan masuk `.gitignore`. |
| Data UMKM & Program | Akses tidak sah ke data Admin atau UMKM lain | RBAC melalui route guard, data layer, dan isolasi konteks RAG. |
| Endpoint Server Functions | Payload tidak valid dan CSRF | Validasi Zod dan `createCsrfMiddleware` pada `src/start.ts`. |
| Chat AI Assistant | Prompt injection | Sanitasi input, instruksi sistem ketat, dan pemisahan konteks sebagai data. |
| Wallet Pengguna | Pencurian kunci privat atau transaksi tidak sah | Tidak ada permintaan private key/seed phrase; tanda tangan dilakukan melalui Phantom. |
| Transaksi Blockchain | Metadata sensitif tercatat secara permanen | Hanya metadata pseudonim yang dikirim ke SPL Memo. |
| Integritas Dokumen | Perubahan dokumen setelah pelaporan | Menggunakan `docHash` sebagai referensi pemeriksaan integritas. |

---

## 7. Teknologi yang Digunakan

| Kategori | Teknologi |
|---|---|
| Frontend | React 19, TypeScript |
| Full-Stack Framework | TanStack Start |
| Routing | TanStack Router |
| Data Fetching | TanStack Query |
| UI | Tailwind CSS v4, Radix UI |
| Icons | Lucide Icons |
| Visualisasi | Recharts |
| Notifikasi | Sonner |
| Backend | TanStack Start Server Functions |
| Validasi | Zod |
| Blockchain | Solana Devnet |
| Blockchain SDK | `@solana/web3.js` |
| Wallet | Phantom Wallet |
| Blockchain Program | SPL Memo Program |
| AI | Google Gemini API / OpenAI API |
| RAG | Custom Vector Store + Cosine Similarity |
| Testing | Vitest, Testing Library |
| Build Tool | Vite |

---

## 8. Cara Menjalankan Project

### Prasyarat

- Node.js versi 20.6 atau lebih baru (disarankan Node.js 22+).
- npm.
- Google Chrome atau Microsoft Edge.
- Ekstensi Phantom Wallet untuk pengujian transaksi Solana Devnet.

### Langkah Instalasi

**1. Clone atau buka project**

```bash
git clone <repository-url>
cd <nama-folder-project>
```

Jika project sudah tersedia secara lokal, langsung buka folder project melalui VS Code.

**2. Install dependencies**

```bash
npm install
```

**3. Siapkan environment variable**

Salin `.env.example` menjadi `.env`.

```bash
cp .env.example .env
```

Kemudian isi API key AI yang digunakan:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

API key dapat diperoleh melalui [Google AI Studio](https://aistudio.google.com/apikey).

Alternatifnya, gunakan OpenAI API sesuai konfigurasi provider yang tersedia.

> **Penting:** Jangan menambahkan API key ke kode frontend atau variabel berawalan `VITE_`. Pastikan file `.env` tidak di-commit ke Git.

**4. Jalankan development server**

```bash
npm run dev
```

Aplikasi berjalan di:

```text
http://localhost:8080
```

Atau gunakan alamat dan port yang ditampilkan Vite di terminal.

**5. Build dan pengujian**

```bash
npm test
npx tsc --noEmit
npm run build
```

---

## 9. Akun Demo & Cara Menguji Fitur

Semua akun demo menggunakan password:

`demo123`

| Peran | Email | Halaman AI Assistant |
|---|---|---|
| Admin / Penyalur | `admin@demo.id` | `/app/admin/ai` |
| Auditor | `auditor@demo.id` | `/app/auditor/ai` |
| UMKM 1–8 | `umkm1@demo.id` – `umkm8@demo.id` | `/app/umkm/ai` |

### 9.1. Menguji AI RAG

1. Login sebagai Admin menggunakan `admin@demo.id` / `demo123`.
2. Buka menu AI Assistant.
3. Pilih tab Knowledge Base.
4. Klik **Muat Knowledge Bawaan** untuk memproses 7 dokumen panduan sistem.
5. Pindah ke tab Chat AI.
6. Ajukan pertanyaan, misalnya:
   - Bagaimana mekanisme penyaluran dana UMKM?
   - Apa persyaratan penerima bantuan UMKM?
   - Bagaimana cara melaporkan penggunaan dana?
7. Uji pertanyaan di luar knowledge base untuk memastikan AI membatasi jawaban sesuai konteks.

### 9.2. Menguji Integrasi Solana Devnet

**Langkah 1 — Siapkan Phantom Wallet**

1. Buka Google Chrome atau Microsoft Edge.
2. Pastikan ekstensi Phantom Wallet sudah terpasang.
3. Buka pengaturan Phantom.
4. Aktifkan jaringan Devnet melalui pengaturan Developer Settings / Testnet Mode sesuai versi Phantom yang digunakan.
5. Pastikan wallet berada pada jaringan Solana Devnet.

**Langkah 2 — Hubungkan Wallet**

1. Jalankan aplikasi UMKM Fund Trace.
2. Login menggunakan salah satu akun demo.
3. Klik **Connect Wallet** pada bagian kanan atas.
4. Setujui koneksi melalui popup Phantom.
5. Pastikan alamat wallet berhasil ditampilkan.

**Langkah 3 — Isi Saldo SOL Devnet**

Transaksi Devnet membutuhkan SOL Devnet untuk biaya transaksi.

Tersedia dua cara:

- Menggunakan tombol **Airdrop 1 SOL (Devnet)** pada komponen wallet.
- Menggunakan layanan faucet resmi: [https://faucet.solana.com](https://faucet.solana.com).

Airdrop hanya memberikan SOL pada jaringan pengujian, bukan SOL Mainnet.

**Langkah 4 — Lakukan Transaksi**

Aktifkan switch:

`Catat ke Solana Devnet (Phantom)`

Kemudian lakukan salah satu aktivitas berikut:

- Admin: Distribusi Dana.
- Admin: Koreksi Dana.
- UMKM: Penggunaan Dana.
- Auditor: Verifikasi Dokumen.

**Langkah 5 — Konfirmasi Transaksi**

1. Sistem mempersiapkan metadata transaksi.
2. Popup Phantom akan muncul untuk meminta persetujuan tanda tangan.
3. Periksa dan setujui transaksi.
4. Tunggu proses pengiriman dan konfirmasi melalui RPC.
5. Setelah berhasil, sistem akan menampilkan informasi transaksi Solana Devnet.

### 9.3. Cara Melihat Hash Transaksi di Solana Explorer

Setiap transaksi yang berhasil dicatat ke Solana Devnet menghasilkan transaction signature yang dapat digunakan untuk menelusuri transaksi.

**Cara pertama — Melalui aplikasi:**

- Buka halaman detail transaksi.
- Klik badge **Solana Devnet** atau tombol **Cari di Solana Explorer**.
- Sistem akan mengarahkan pengguna ke halaman transaksi terkait.

**Cara kedua — Melalui Solana Explorer:**

1. Salin transaction signature dari detail transaksi.
2. Buka [Solana Explorer — Devnet](https://explorer.solana.com/?cluster=devnet).
3. Tempel signature pada kolom pencarian.
4. Buka hasil transaksi.
5. Periksa status transaksi dan informasi Memo pada bagian detail transaksi.

Informasi Memo berisi metadata pseudonim yang dicatat oleh aplikasi, bukan identitas asli penerima bantuan.

**Catatan:** Pastikan Explorer menggunakan jaringan Devnet. Transaksi Devnet tidak akan ditemukan apabila pencarian dilakukan pada jaringan Mainnet.

---

## 10. Ringkasan Perbaikan & Pengujian Terbaru

Pembaruan terbaru mencakup pengembangan integrasi blockchain dan penyempurnaan sistem sebelumnya.

### Integrasi Blockchain

- Mengintegrasikan Solana Devnet menggunakan `@solana/web3.js`.
- Mengimplementasikan SPL Memo Program untuk pencatatan metadata pseudonim.
- Menambahkan tanda tangan transaksi melalui Phantom Wallet.
- Menambahkan mekanisme polling konfirmasi transaksi melalui RPC.
- Menambahkan verifikasi transaksi langsung ke Solana Devnet.
- Menambahkan fitur pemeriksaan saldo dan airdrop SOL Devnet.
- Menambahkan transaction signature, slot, dan Explorer URL.
- Mempertahankan mode blockchain simulasi (`mockChain`).

### Pembaruan Data Layer dan UI

- Menambahkan identifikasi sumber transaksi `SIMULASI` dan `SOLANA_DEVNET`.
- Menambahkan informasi signer dan Explorer URL.
- Menghubungkan transaksi Admin, UMKM, dan Auditor dengan adapter blockchain.
- Menambahkan ChainBadge dan ChainModeSwitch.
- Menambahkan tautan Solana Explorer pada daftar dan detail transaksi.
- Memasukkan informasi sumber blockchain dan transaction hash ke konteks AI Assistant.

### Perbaikan AI RAG Sebelumnya

- Memperbarui model embedding Gemini dari `text-embedding-004` menjadi `gemini-embedding-001`.
- Menambahkan auto-discovery fallback melalui `ListModels`.
- Memperbaiki bug infinite loop pada `chunkText`.
- Menambahkan dukungan dekompresi `FlateDecode` untuk PDF.
- Memperbaiki konversi base64 untuk file berukuran lebih besar.
- Memperbaiki layout responsif dan auto-scroll AI Assistant.
- Memperkuat sanitasi prompt injection dan konfigurasi `.gitignore`.

### Hasil Pengujian Terbaru

| Pengujian | Hasil |
|---|---|
| TypeScript (`tsc --noEmit`) | 0 error |
| Vitest | 5 file test |
| Total unit test | 22/22 passed |
| Vite Build | Berhasil |
| Exit Code | 0 |

Pengujian tersebut menunjukkan bahwa implementasi terbaru berhasil melewati pemeriksaan TypeScript, seluruh unit test yang dijalankan, dan proses build produksi.

---

## 11. Batasan Prototype & Pengembangan Selanjutnya

Meskipun sudah mendukung integrasi Solana Devnet, aplikasi masih memiliki beberapa batasan:

1. **Jaringan Blockchain:** Integrasi saat ini menggunakan Solana Devnet untuk pengujian, belum menggunakan Solana Mainnet dan belum melibatkan smart contract khusus. Pencatatan dilakukan melalui SPL Memo Program.

2. **Penyimpanan Data:** Data utama aplikasi masih menggunakan `localStorage` browser dan belum menggunakan database backend terpusat untuk penyimpanan multi-pengguna secara produksi.

3. **Penyimpanan Ledger:** Mode `mockChain` tetap tersedia sebagai simulasi lokal, sedangkan mode `SOLANA_DEVNET` mengirim transaksi nyata ke jaringan pengujian. Keduanya memiliki karakteristik penyimpanan yang berbeda.

4. **AI RAG:** Vector store menggunakan penyimpanan lokal berbasis JSON dan pencarian cosine similarity sehingga belum dirancang untuk skala produksi multi-server.

5. **Ekstraksi Dokumen:** Ekstraksi PDF mendukung teks, sedangkan PDF hasil pemindaian atau gambar memerlukan OCR eksternal.

6. **Data Pengujian:** Akun dan data UMKM yang tersedia masih berupa data demo, bukan data penerima bantuan sebenarnya.

### Potensi Pengembangan Selanjutnya

- Migrasi penyimpanan data ke database terpusat seperti PostgreSQL atau MySQL.
- Pengembangan smart contract khusus untuk pengelolaan program bantuan UMKM.
- Penguatan validasi transaksi dan sinkronisasi status blockchain dengan database aplikasi.
- Pengembangan sistem autentikasi dan otorisasi untuk lingkungan produksi.
- Pengembangan integrasi RAG dengan database dan knowledge base yang lebih besar.
- Pengembangan dashboard monitoring transaksi dan audit trail secara lebih komprehensif.

---

## 12. Lisensi dan Penggunaan

UMKM Fund Trace merupakan prototype aplikasi untuk kebutuhan pengembangan, pembelajaran, demonstrasi, dan penelitian mengenai transparansi penyaluran dana bantuan UMKM menggunakan teknologi blockchain dan AI berbasis RAG.

Seluruh transaksi yang dilakukan dalam demonstrasi blockchain menggunakan jaringan Solana Devnet dan tidak merepresentasikan transaksi keuangan nyata.