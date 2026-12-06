import { allocatedForProgram } from "@/lib/data/calc";
import type { DbState, UsageReport } from "@/lib/data/types";

export function programBars(db: DbState) {
  return db.programs.map((p) => {
    const rs = db.reports.filter((r) => r.programId === p.id);
    return {
      name: p.name.replace(/^Program /, "").replace(/ 2026$/, ""),
      anggaran: p.budget,
      dialokasikan: allocatedForProgram(db, p.id),
      terverifikasi: rs
        .filter((r) => r.status === "Terverifikasi")
        .reduce((s, r) => s + r.amount, 0),
      diajukan: rs.filter((r) => r.status === "Menunggu").reduce((s, r) => s + r.amount, 0),
    };
  });
}

export function categoryPie(reports: UsageReport[]) {
  const m = new Map<string, number>();
  reports
    .filter((r) => r.status === "Terverifikasi")
    .forEach((r) => m.set(r.category, (m.get(r.category) ?? 0) + r.amount));
  return [...m].map(([name, value]) => ({ name, value }));
}

export const CATEGORIES = [
  "Bahan Baku",
  "Peralatan",
  "Pemasaran Digital",
  "Pengemasan",
  "Pelatihan",
  "Operasional",
];
