// Client-side mock store (demo only — persisted in this browser, not a real database).
import { useSyncExternalStore } from "react";
import * as A from "./actions";
import { accountName, accounts, buildSeed, DEMO_PASSWORD } from "./seed";
import type { Account, DbState } from "./types";

const KEY = "umkm-fund-trace-demo-v1";
let state: DbState | null = null;
const listeners = new Set<() => void>();

export function load(): DbState {
  if (state) return state;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    state = raw ? (JSON.parse(raw) as DbState) : buildSeed();
  } catch {
    state = buildSeed();
  }
  return state;
}
function set(next: DbState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function useDb(): DbState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    load,
    load,
  );
}

export function currentAccount(db: DbState): Account | null {
  const a = accounts.find((x) => x.id === db.session?.accountId);
  return a ? { ...a, name: accountName(a, db) } : null;
}
export function useAccount() {
  return currentAccount(useDb());
}

type Out = { ok: true; id: string } | { ok: false; error: string };
function run(fn: (db: DbState, actor: Account, now: string) => A.Result): Out {
  const db = load();
  const actor = currentAccount(db);
  if (!actor) return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  const r = fn(db, actor, new Date().toISOString());
  if (!r.ok) return r;
  set(r.db);
  return { ok: true, id: r.id };
}

export const api = {
  login(email: string, password: string): Out {
    const a = accounts.find((x) => x.email === email.trim().toLowerCase());
    if (!a || password !== DEMO_PASSWORD)
      return { ok: false, error: "Email atau password demo salah." };
    set({ ...load(), session: { accountId: a.id } });
    return { ok: true, id: a.id };
  },
  logout() {
    set({ ...load(), session: null });
  },
  reset() {
    const s = load().session;
    set({ ...buildSeed(), session: s });
  },
  createProgram: (p: Parameters<typeof A.createProgram>[2]) =>
    run((db, a, n) => A.createProgram(db, a, p, n)),
  updateProgram: (id: string, p: Parameters<typeof A.createProgram>[2], allocated: number) =>
    run((db, a, n) => A.updateProgram(db, a, id, p, allocated, n)),
  addUmkm: (u: Parameters<typeof A.addUmkm>[2]) => run((db, a, n) => A.addUmkm(db, a, u, n)),
  allocate: (x: Parameters<typeof A.allocate>[2]) => run((db, a, n) => A.allocate(db, a, x, n)),
  correct: (ref: string, delta: number, note: string) =>
    run((db, a, n) => A.correctAllocation(db, a, ref, delta, note, n)),
  submitUsage: (s: Parameters<typeof A.submitUsage>[2]) =>
    run((db, a, n) => A.submitUsage(db, a, s, n)),
  review: (id: string, d: "Terverifikasi" | "Ditolak", reason: string) =>
    run((db, a, n) => A.reviewReport(db, a, id, d, reason, n)),
};
