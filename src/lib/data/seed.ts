// Demo dataset built through the same actions the UI uses, so every number is consistent.
import * as A from "./actions";
import type { Account, DbState } from "./types";

export const DEMO_PASSWORD = "demo123";

export const accounts: Account[] = [
  { id: "ACC-ADMIN", email: "admin@demo.id", name: "Admin Penyalur Demo", role: "admin" },
  { id: "ACC-AUDIT", email: "auditor@demo.id", name: "Auditor Demo", role: "auditor" },
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `ACC-U${i + 1}`,
    email: `umkm${i + 1}@demo.id`,
    name: "",
    role: "umkm" as const,
    umkmId: `UMKM-00${i + 1}`,
  })),
];

const umkmSeed = [
  ["Kopi Nusantara Demo", "Kuliner", 0],
  ["Batik Aruna Demo", "Fesyen", 0],
  ["Roti Pagi Demo", "Kuliner", 1],
  ["Anyaman Lestari Demo", "Kerajinan", 1],
  ["Sambal Bunda Demo", "Kuliner", 1],
  ["Tenun Senja Demo", "Fesyen", 2],
  ["Keramik Tanah Demo", "Kerajinan", 2],
  ["Madu Hutan Demo", "Agribisnis", 0],
] as const;

export function buildSeed(): DbState {
  let db: DbState = {
    programs: [],
    umkms: [],
    ledger: [],
    allocations: [],
    reports: [],
    audit: [],
    session: null,
  };
  const admin = accounts[0]!,
    auditor = accounts[1]!;
  let day = 0;
  const t = () =>
    new Date(Date.UTC(2026, 0, 5 + day++, 2 + (day % 7), (day * 13) % 60)).toISOString();
  const ok = (r: A.Result) => {
    if (!r.ok) throw new Error(r.error);
    db = r.db;
    return r.id;
  };

  const progs = [
    [
      "Program Modal Usaha Digital 2026",
      "Modal kerja dan digitalisasi pemasaran untuk UMKM.",
      500_000_000,
    ],
    ["Program Penguatan Produksi UMKM", "Peralatan produksi dan bahan baku.", 400_000_000],
    [
      "Program Transformasi UMKM Lokal",
      "Pelatihan, sertifikasi, dan pengemasan produk.",
      300_000_000,
    ],
  ] as const;
  const pIds = progs.map(([name, description, budget]) =>
    ok(A.createProgram(db, admin, { name, description, budget, status: "Aktif" }, t())),
  );
  umkmSeed.forEach(([name, sector, pi]) =>
    ok(A.addUmkm(db, admin, { name, sector, programId: pIds[pi]! }, t())),
  );

  const allocs: [number, number][] = [
    [0, 60e6],
    [1, 45e6],
    [7, 50e6],
    [2, 40e6],
    [3, 35e6],
    [4, 30e6],
    [5, 40e6],
    [6, 35e6],
    [0, 25e6],
    [2, 20e6],
  ];
  allocs.forEach(([ui, amt], i) => {
    const u = db.umkms[ui]!;
    ok(
      A.allocate(
        db,
        admin,
        {
          programId: u.programId,
          umkmId: u.id,
          amount: amt,
          note: i < 8 ? "Pencairan tahap 1" : "Pencairan tahap 2",
        },
        t(),
      ),
    );
  });

  const cats = [
    "Bahan Baku",
    "Peralatan",
    "Pemasaran Digital",
    "Pengemasan",
    "Pelatihan",
    "Operasional",
  ];
  const usages: [number, number, "Terverifikasi" | "Ditolak" | "Menunggu"][] = [
    [0, 15e6, "Terverifikasi"],
    [0, 12e6, "Terverifikasi"],
    [1, 20e6, "Terverifikasi"],
    [2, 18e6, "Terverifikasi"],
    [3, 10e6, "Terverifikasi"],
    [4, 9e6, "Ditolak"],
    [5, 7.5e6, "Ditolak"],
    [5, 8e6, "Menunggu"],
    [6, 14e6, "Menunggu"],
    [7, 11e6, "Menunggu"],
    [0, 9e6, "Menunggu"],
    [2, 6e6, "Menunggu"],
  ];
  usages.forEach(([ui, amt, status], i) => {
    const acc = accounts.find((a) => a.umkmId === db.umkms[ui]!.id)!;
    const ts = t();
    const rid = ok(
      A.submitUsage(
        db,
        { ...acc, name: db.umkms[ui]!.name },
        {
          programId: db.umkms[ui]!.programId,
          category: cats[i % cats.length]!,
          amount: amt,
          date: ts.slice(0, 10),
          note: `Pembelian ${cats[i % cats.length]!.toLowerCase()} untuk kegiatan usaha (demo).`,
          docName: `nota-demo-${i + 1}.pdf`,
        },
        ts,
      ),
    );
    if (status !== "Menunggu")
      ok(
        A.reviewReport(
          db,
          auditor,
          rid,
          status,
          status === "Ditolak" ? "Nominal pada nota tidak sesuai dengan laporan." : "",
          t(),
        ),
      );
  });
  return db;
}

export function accountName(a: Account, db: DbState) {
  return a.role === "umkm" ? (db.umkms.find((u) => u.id === a.umkmId)?.name ?? a.email) : a.name;
}
