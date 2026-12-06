import { describe, expect, it } from "vitest";
import * as A from "@/lib/data/actions";
import { mockChain } from "@/lib/data/blockchain";
import { allocatedForProgram, availableToSubmit, remainingForUmkm, totals } from "@/lib/data/calc";
import { accounts, buildSeed } from "@/lib/data/seed";

const admin = accounts[0]!,
  auditor = accounts[1]!;
const now = "2026-10-13T00:00:00.000Z";

describe("fund rules", () => {
  it("seeds the required demo volumes", () => {
    const db = buildSeed();
    const t = totals(db);
    expect(db.programs).toHaveLength(3);
    expect(db.umkms).toHaveLength(8);
    expect(db.ledger.filter((x) => x.type === "ALOKASI")).toHaveLength(10);
    expect(db.reports).toHaveLength(12);
    expect(t.pendingCount).toBe(5);
  });
  it("rejects allocation above program budget", () => {
    const db = buildSeed();
    const p = db.programs[2]!;
    const left = p.budget - allocatedForProgram(db, p.id);
    const u = db.umkms.find((x) => x.programId === p.id)!;
    expect(
      A.allocate(db, admin, { programId: p.id, umkmId: u.id, amount: left + 1, note: "" }, now).ok,
    ).toBe(false);
    expect(
      A.allocate(db, admin, { programId: p.id, umkmId: u.id, amount: left, note: "" }, now).ok,
    ).toBe(true);
  });
  it("rejects non-positive amounts", () => {
    const db = buildSeed();
    expect(
      A.allocate(
        db,
        admin,
        { programId: db.programs[0]!.id, umkmId: db.umkms[0]!.id, amount: -5, note: "" },
        now,
      ).ok,
    ).toBe(false);
  });
  it("blocks usage above available funds and only admins can allocate", () => {
    const db = buildSeed();
    const acc = { ...accounts.find((a) => a.umkmId === "UMKM-001")!, name: "x" };
    const pid = db.umkms[0]!.programId;
    const avail = availableToSubmit(db, "UMKM-001", pid);
    const base = {
      programId: pid,
      category: "Bahan Baku",
      date: "2026-10-01",
      note: "",
      docName: "a.pdf",
    };
    expect(A.submitUsage(db, acc, { ...base, amount: avail + 1 }, now).ok).toBe(false);
    expect(
      A.allocate(db, acc, { programId: pid, umkmId: "UMKM-001", amount: 1, note: "" }, now).ok,
    ).toBe(false);
  });
  it("rejected usage does not reduce remaining balance; verified does", () => {
    let db = buildSeed();
    const rep = db.reports.find((r) => r.status === "Menunggu")!;
    const before = remainingForUmkm(db, rep.umkmId);
    const rej = A.reviewReport(db, auditor, rep.id, "Ditolak", "Nota tidak valid", now);
    if (!rej.ok) throw new Error(rej.error);
    expect(remainingForUmkm(rej.db, rep.umkmId)).toBe(before);
    const ver = A.reviewReport(db, auditor, rep.id, "Terverifikasi", "", now);
    if (!ver.ok) throw new Error(ver.error);
    db = ver.db;
    expect(remainingForUmkm(db, rep.umkmId)).toBe(before - rep.amount);
    expect(db.audit.at(-1)?.entityId).toBe(rep.id);
  });
  it("ledger hashes verify and detect tampering", () => {
    const db = buildSeed();
    expect(db.ledger.every((t) => mockChain.verifyTx(t))).toBe(true);
    expect(mockChain.verifyTx({ ...db.ledger[0]!, amount: 1 })).toBe(false);
  });
});
