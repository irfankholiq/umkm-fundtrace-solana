import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Building2, FileCheck2, Link2, ShieldCheck, Waypoints } from "lucide-react";
import { Logo } from "@/components/app/logo";
import { SimBadge } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { shortHash, shortRp, totals } from "@/lib/data/calc";
import { buildSeed } from "@/lib/data/seed";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "UMKM Fund Trace — Transparansi Dana UMKM" },
      {
        name: "description",
        content:
          "Prototype pelacakan dana UMKM dari penyalur hingga penggunaan, dengan audit trail berbasis simulasi blockchain.",
      },
      { property: "og:title", content: "UMKM Fund Trace — Transparansi Dana UMKM" },
      {
        property: "og:description",
        content:
          "Lacak alokasi dan penggunaan dana UMKM dengan audit trail tamper-resistant (simulasi).",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const seed = buildSeed();
const t = totals(seed);

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <Button asChild variant="outline" size="sm">
          <Link to="/login">Masuk</Link>
        </Button>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 lg:grid-cols-2">
        <div>
          <SimBadge />
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Transparansi Dana, <span className="text-success">Kepercayaan</span> untuk UMKM
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Lacak perjalanan dana dari penyalur ke UMKM hingga penggunaannya. Setiap transaksi
            dicatat sebagai audit trail berantai yang dapat diverifikasi auditor.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/login">
                Masuk Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#cara-kerja">Lihat Cara Kerja</a>
            </Button>
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Ledger terbaru (demo)
          </p>
          <div className="space-y-2">
            {seed.ledger
              .slice(-5)
              .reverse()
              .map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg border bg-background px-3 py-2.5"
                >
                  <div>
                    <div className="text-sm font-semibold">
                      {tx.type}{" "}
                      <span className="font-mono text-xs text-muted-foreground">
                        #{tx.blockNumber}
                      </span>
                    </div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {shortHash(tx.txHash)}
                    </div>
                  </div>
                  <div className="text-right text-sm font-medium">
                    {tx.amount ? shortRp(tx.amount) : "—"}
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {tx.recipientPseudoId}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-3">
          {[
            {
              i: Waypoints,
              h: "Fund Tracking",
              d: "Pantau alokasi, pengajuan, dan penggunaan terverifikasi per program dan per UMKM.",
            },
            {
              i: Link2,
              h: "Blockchain Audit Trail",
              d: "Setiap catatan memiliki hash yang terantai ke catatan sebelumnya sehingga perubahan terdeteksi.",
            },
            {
              i: FileCheck2,
              h: "Document Verification",
              d: "Hash bukti nota dicocokkan oleh auditor sebelum laporan disetujui atau ditolak.",
            },
          ].map((f) => (
            <div key={f.h}>
              <f.i className="h-6 w-6 text-success" />
              <h3 className="mt-3 font-bold">{f.h}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="cara-kerja" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold tracking-tight">Cara kerja</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              i: Building2,
              h: "1. Admin / Penyalur",
              d: "Membuat program, mendaftarkan UMKM, dan mengalokasikan dana.",
            },
            {
              i: FileCheck2,
              h: "2. UMKM",
              d: "Mencatat penggunaan dana dan mengunggah bukti nota.",
            },
            {
              i: ShieldCheck,
              h: "3. Auditor",
              d: "Menelusuri audit trail, mencocokkan hash, lalu memverifikasi atau menolak.",
            },
          ].map((s) => (
            <div key={s.h} className="rounded-xl border bg-card p-5">
              <s.i className="h-5 w-5 text-primary" />
              <h3 className="mt-3 font-semibold">{s.h}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            ["Program", t.budget ? String(seed.programs.length) : "0"],
            ["Dana dialokasikan", shortRp(t.allocated)],
            ["UMKM penerima", String(t.recipients)],
            ["Transaksi tercatat", String(t.txCount)],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl border bg-card p-5">
              <div className="text-2xl font-extrabold">{v}</div>
              <div className="text-xs text-muted-foreground">{l}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          * Statistik di atas adalah data simulasi untuk demonstrasi.
        </p>
      </section>

      <footer className="border-t bg-card">
        <div className="mx-auto max-w-6xl px-4 py-8 text-xs text-muted-foreground">
          UMKM Fund Trace — prototype akademik sistem pelacakan dana UMKM. Menggunakan data demo dan
          simulasi blockchain; tidak melibatkan uang atau jaringan publik.
        </div>
      </footer>
    </div>
  );
}
