import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, CheckCircle2, FileText, Wallet } from "lucide-react";
import { PieCard } from "@/components/app/charts";
import { categoryPie } from "@/components/app/dash-data";
import { TxExplorer } from "@/components/app/tx-explorer";
import { DemoNote, PageHeader, StatCard } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { allocatedForUmkm, remainingForUmkm, rupiah, usageForUmkm } from "@/lib/data/calc";
import { useAccount, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/umkm/")({ component: UmkmDash });

function UmkmDash() {
  const db = useDb();
  const acc = useAccount()!;
  const id = acc.umkmId!;
  const u = usageForUmkm(db, id);
  const mine = db.reports.filter((r) => r.umkmId === id);
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Halo, ${acc.name}`}
        desc="Ringkasan dana usaha Anda."
        actions={
          <Button asChild>
            <Link to="/app/umkm/usage">Catat penggunaan</Link>
          </Button>
        }
      />
      <DemoNote />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Dana dialokasikan"
          value={rupiah(allocatedForUmkm(db, id))}
          icon={<Banknote className="h-4 w-4" />}
        />
        <StatCard
          label="Penggunaan terverifikasi"
          value={rupiah(u.verified)}
          hint={`${rupiah(u.pending)} menunggu verifikasi`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard
          label="Saldo tersisa"
          value={rupiah(remainingForUmkm(db, id))}
          hint="Dialokasikan − terverifikasi"
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatCard
          label="Laporan penggunaan"
          value={mine.length}
          hint={`${mine.filter((r) => r.status === "Ditolak").length} ditolak`}
          icon={<FileText className="h-4 w-4" />}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <PieCard title="Penggunaan terverifikasi per kategori" data={categoryPie(mine)} />
        </div>
        <div className="lg:col-span-3">
          <h2 className="mb-3 font-semibold">Transaksi terbaru</h2>
          <TxExplorer db={db} umkmId={id} showUmkm={false} limit={6} />
        </div>
      </div>
    </div>
  );
}
