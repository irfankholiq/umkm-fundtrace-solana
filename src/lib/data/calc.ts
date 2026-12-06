// Pure business rules. Every dashboard number is derived from here so cards,
// charts, tables and reports stay consistent.
import type { DbState, UsageReport } from "./types";

export function allocatedForProgram(db: Pick<DbState, "ledger">, programId: string) {
  return db.ledger
    .filter((t) => t.programId === programId && (t.type === "ALOKASI" || t.type === "KOREKSI"))
    .reduce((s, t) => s + t.amount, 0);
}

export function allocatedForUmkm(
  db: Pick<DbState, "ledger" | "allocations">,
  umkmId: string,
  programId?: string,
) {
  const ids = new Set(db.allocations.filter((a) => a.umkmId === umkmId).map((a) => a.txId));
  return db.ledger
    .filter(
      (t) =>
        (ids.has(t.id) || (t.type === "KOREKSI" && t.refTxId && ids.has(t.refTxId))) &&
        (!programId || t.programId === programId),
    )
    .reduce((s, t) => s + t.amount, 0);
}

const sumBy = (rs: UsageReport[], status: UsageReport["status"]) =>
  rs.filter((r) => r.status === status).reduce((s, r) => s + r.amount, 0);

export function usageForUmkm(db: Pick<DbState, "reports">, umkmId: string, programId?: string) {
  const rs = db.reports.filter(
    (r) => r.umkmId === umkmId && (!programId || r.programId === programId),
  );
  return {
    pending: sumBy(rs, "Menunggu"),
    verified: sumBy(rs, "Terverifikasi"),
    rejected: sumBy(rs, "Ditolak"),
  };
}

/** Remaining = allocated − verified usage. Rejected usage never counts. */
export function remainingForUmkm(db: DbState, umkmId: string, programId?: string) {
  return allocatedForUmkm(db, umkmId, programId) - usageForUmkm(db, umkmId, programId).verified;
}

/** Amount still available for NEW usage submissions (pending reports reserve funds). */
export function availableToSubmit(db: DbState, umkmId: string, programId: string) {
  const u = usageForUmkm(db, umkmId, programId);
  return allocatedForUmkm(db, umkmId, programId) - u.verified - u.pending;
}

export function validateAllocation(db: DbState, programId: string, amount: number): string | null {
  const p = db.programs.find((x) => x.id === programId);
  if (!p) return "Program tidak ditemukan.";
  if (p.status !== "Aktif") return "Program tidak aktif.";
  if (!Number.isFinite(amount) || amount <= 0) return "Nominal harus lebih dari 0.";
  if (allocatedForProgram(db, programId) + amount > p.budget)
    return "Alokasi melebihi sisa anggaran program.";
  return null;
}

export function validateUsage(
  db: DbState,
  umkmId: string,
  programId: string,
  amount: number,
): string | null {
  if (!Number.isFinite(amount) || amount <= 0) return "Nominal harus lebih dari 0.";
  if (amount > availableToSubmit(db, umkmId, programId))
    return "Nominal melebihi dana yang tersedia.";
  return null;
}

export function totals(db: DbState) {
  const budget = db.programs.reduce((s, p) => s + p.budget, 0);
  const allocated = db.programs.reduce((s, p) => s + allocatedForProgram(db, p.id), 0);
  const verified = sumBy(db.reports, "Terverifikasi");
  const pending = sumBy(db.reports, "Menunggu");
  const recipients = new Set(db.allocations.map((a) => a.umkmId)).size;
  const count = (s: UsageReport["status"]) => db.reports.filter((r) => r.status === s).length;
  return {
    budget,
    allocated,
    verified,
    pending,
    recipients,
    txCount: db.ledger.length,
    pendingCount: count("Menunggu"),
    verifiedCount: count("Terverifikasi"),
    rejectedCount: count("Ditolak"),
  };
}

export const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
export const shortRp = (n: number) =>
  n >= 1e9 ? `Rp${(n / 1e9).toFixed(1)}M` : n >= 1e6 ? `Rp${(n / 1e6).toFixed(0)}jt` : rupiah(n);
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
export const shortHash = (h?: string) => (h ? `${h.slice(0, 10)}…${h.slice(-6)}` : "-");
