// Pure state transitions (mock data-access layer). Each returns a new state or an
// error. Swap these for Laravel REST calls later without touching UI code.
import { mockChain, simHash } from "./blockchain";
import { validateAllocation, validateUsage } from "./calc";
import type { TxInput } from "./blockchain";
import type { Account, DbState, Program, ProgramStatus, Umkm, UsageReport } from "./types";

export type Result = { ok: true; db: DbState; id: string } | { ok: false; error: string };

const pad = (n: number, w = 3) => String(n).padStart(w, "0");
const nextId = (prefix: string, n: number) => `${prefix}-${pad(n + 1)}`;

function log(
  db: DbState,
  actor: Account,
  action: string,
  entityId: string,
  detail: string,
  now: string,
): DbState {
  return {
    ...db,
    audit: [
      ...db.audit,
      {
        id: nextId("LOG", db.audit.length),
        timestamp: now,
        actorRole: actor.role,
        actorName: actor.name,
        action,
        entityId,
        detail,
      },
    ],
  };
}

function record(db: DbState, input: Omit<TxInput, "id">): { db: DbState; id: string } {
  const id = nextId("TX", db.ledger.length);
  const ordered: TxInput = {
    id,
    type: input.type,
    programId: input.programId,
    recipientPseudoId: input.recipientPseudoId,
    amount: input.amount,
    timestamp: input.timestamp,
    ...(input.docHash ? { docHash: input.docHash } : {}),
    ...(input.refTxId ? { refTxId: input.refTxId } : {}),
  };
  return { db: { ...db, ledger: [...db.ledger, mockChain.record(ordered, db.ledger)] }, id };
}

const deny = (actor: Account, ...roles: Account["role"][]) =>
  roles.includes(actor.role)
    ? null
    : ({ ok: false, error: "Akses ditolak untuk role ini." } as const);

export function createProgram(
  db: DbState,
  actor: Account,
  p: { name: string; description: string; budget: number; status: ProgramStatus },
  now: string,
): Result {
  const d = deny(actor, "admin");
  if (d) return d;
  if (p.name.trim().length < 3) return { ok: false, error: "Nama program minimal 3 karakter." };
  if (!(p.budget > 0)) return { ok: false, error: "Anggaran harus lebih dari 0." };
  const id = `PRG-${pad(db.programs.length + 1)}`;
  const prog: Program = { id, ...p, name: p.name.trim(), createdAt: now };
  return {
    ok: true,
    id,
    db: log(
      { ...db, programs: [...db.programs, prog] },
      actor,
      "Program dibuat",
      id,
      `${prog.name} — anggaran ${p.budget}`,
      now,
    ),
  };
}

export function updateProgram(
  db: DbState,
  actor: Account,
  id: string,
  p: { name: string; description: string; budget: number; status: ProgramStatus },
  allocated: number,
  now: string,
): Result {
  const d = deny(actor, "admin");
  if (d) return d;
  if (p.name.trim().length < 3) return { ok: false, error: "Nama program minimal 3 karakter." };
  if (p.budget < allocated)
    return {
      ok: false,
      error: "Anggaran tidak boleh lebih kecil dari dana yang sudah dialokasikan.",
    };
  return {
    ok: true,
    id,
    db: log(
      { ...db, programs: db.programs.map((x) => (x.id === id ? { ...x, ...p } : x)) },
      actor,
      "Program diperbarui",
      id,
      `${p.name} — anggaran ${p.budget}, status ${p.status}`,
      now,
    ),
  };
}

export function addUmkm(
  db: DbState,
  actor: Account,
  u: { name: string; sector: string; programId: string },
  now: string,
): Result {
  const d = deny(actor, "admin");
  if (d) return d;
  if (u.name.trim().length < 3) return { ok: false, error: "Nama usaha minimal 3 karakter." };
  if (!db.programs.some((p) => p.id === u.programId)) return { ok: false, error: "Pilih program." };
  const n = db.umkms.length + 1;
  const id = `UMKM-${pad(n)}`;
  const item: Umkm = {
    id,
    pseudoId:
      "PSN-" +
      simHash(id + "salt-demo")
        .slice(2, 10)
        .toUpperCase(),
    name: u.name.trim(),
    sector: u.sector || "Umum",
    programId: u.programId,
    status: "Aktif",
  };
  return {
    ok: true,
    id,
    db: log({ ...db, umkms: [...db.umkms, item] }, actor, "UMKM ditambahkan", id, item.name, now),
  };
}

export function allocate(
  db: DbState,
  actor: Account,
  a: { programId: string; umkmId: string; amount: number; note: string },
  now: string,
): Result {
  const d = deny(actor, "admin");
  if (d) return d;
  const err = validateAllocation(db, a.programId, a.amount);
  if (err) return { ok: false, error: err };
  const u = db.umkms.find((x) => x.id === a.umkmId);
  if (!u) return { ok: false, error: "UMKM tidak ditemukan." };
  const r = record(db, {
    type: "ALOKASI",
    programId: a.programId,
    recipientPseudoId: u.pseudoId,
    amount: a.amount,
    timestamp: now,
  });
  const next = {
    ...r.db,
    allocations: [...r.db.allocations, { txId: r.id, umkmId: u.id, note: a.note }],
  };
  return {
    ok: true,
    id: r.id,
    db: log(next, actor, "Dana dialokasikan", r.id, `${u.id} • ${a.amount}`, now),
  };
}

export function correctAllocation(
  db: DbState,
  actor: Account,
  refTxId: string,
  delta: number,
  note: string,
  now: string,
): Result {
  const d = deny(actor, "admin");
  if (d) return d;
  const ref = db.ledger.find((t) => t.id === refTxId && t.type === "ALOKASI");
  if (!ref) return { ok: false, error: "Transaksi rujukan tidak ditemukan." };
  if (!note.trim()) return { ok: false, error: "Alasan koreksi wajib diisi." };
  if (delta === 0 || !Number.isFinite(delta))
    return { ok: false, error: "Nominal koreksi tidak valid." };
  if (delta > 0) {
    const e = validateAllocation(db, ref.programId, delta);
    if (e) return { ok: false, error: e };
  }
  const r = record(db, {
    type: "KOREKSI",
    programId: ref.programId,
    recipientPseudoId: ref.recipientPseudoId,
    amount: delta,
    timestamp: now,
    refTxId,
  });
  return {
    ok: true,
    id: r.id,
    db: log(r.db, actor, "Transaksi koreksi", r.id, `Merujuk ${refTxId}: ${delta} — ${note}`, now),
  };
}

export function submitUsage(
  db: DbState,
  actor: Account,
  s: {
    programId: string;
    category: string;
    amount: number;
    date: string;
    note: string;
    docName: string;
  },
  now: string,
): Result {
  const d = deny(actor, "umkm");
  if (d) return d;
  const u = db.umkms.find((x) => x.id === actor.umkmId);
  if (!u) return { ok: false, error: "Akun UMKM tidak valid." };
  if (!s.category) return { ok: false, error: "Pilih kategori pengeluaran." };
  if (!s.docName.trim()) return { ok: false, error: "Lampirkan bukti penggunaan dana." };
  const err = validateUsage(db, u.id, s.programId, s.amount);
  if (err) return { ok: false, error: err };
  const alloc = db.allocations
    .filter((a) => a.umkmId === u.id)
    .map((a) => db.ledger.find((t) => t.id === a.txId)!)
    .find((t) => t.programId === s.programId);
  if (!alloc) return { ok: false, error: "Belum ada alokasi dana pada program ini." };
  const rid = `RPT-${pad(db.reports.length + 1)}`;
  const docContent = `INVOICE DEMO\nRef:${rid}\nKategori:${s.category}\nNominal:${s.amount}\nTanggal:${s.date}\nFile:${s.docName}`;
  const docHash = simHash(docContent);
  const r = record(db, {
    type: "PENGGUNAAN",
    programId: s.programId,
    recipientPseudoId: u.pseudoId,
    amount: s.amount,
    timestamp: now,
    docHash,
    refTxId: alloc.id,
  });
  const rep: UsageReport = {
    id: rid,
    umkmId: u.id,
    programId: s.programId,
    allocationTxId: alloc.id,
    category: s.category,
    amount: s.amount,
    date: s.date,
    note: s.note,
    docName: s.docName.trim(),
    docContent,
    docHash,
    status: "Menunggu",
    txId: r.id,
    createdAt: now,
  };
  return {
    ok: true,
    id: rid,
    db: log(
      { ...r.db, reports: [...r.db.reports, rep] },
      actor,
      "Laporan penggunaan diajukan",
      rid,
      `${s.category} • ${s.amount} • ${r.id}`,
      now,
    ),
  };
}

export function reviewReport(
  db: DbState,
  actor: Account,
  reportId: string,
  decision: "Terverifikasi" | "Ditolak",
  reason: string,
  now: string,
): Result {
  const d = deny(actor, "auditor");
  if (d) return d;
  const rep = db.reports.find((r) => r.id === reportId);
  if (!rep) return { ok: false, error: "Laporan tidak ditemukan." };
  if (rep.status !== "Menunggu") return { ok: false, error: "Laporan sudah diperiksa." };
  if (decision === "Ditolak" && reason.trim().length < 5)
    return { ok: false, error: "Alasan penolakan minimal 5 karakter." };
  const u = db.umkms.find((x) => x.id === rep.umkmId)!;
  const r = record(db, {
    type: decision === "Terverifikasi" ? "VERIFIKASI" : "PENOLAKAN",
    programId: rep.programId,
    recipientPseudoId: u.pseudoId,
    amount: 0,
    timestamp: now,
    docHash: rep.docHash,
    refTxId: rep.txId,
  });
  const reports = r.db.reports.map((x) =>
    x.id === reportId
      ? {
          ...x,
          status: decision,
          ...(decision === "Ditolak" ? { rejectReason: reason.trim() } : {}),
        }
      : x,
  );
  return {
    ok: true,
    id: r.id,
    db: log(
      { ...r.db, reports },
      actor,
      `Status laporan: ${decision}`,
      reportId,
      `Menunggu → ${decision}${reason ? ` (${reason})` : ""} • ${r.id}`,
      now,
    ),
  };
}
