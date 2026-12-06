import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, Building2, CheckCircle2, FolderKanban, Link2 } from "lucide-react";
import { BarsCard, PieCard } from "@/components/app/charts";
import { categoryPie, programBars } from "@/components/app/dash-data";
import { TxExplorer } from "@/components/app/tx-explorer";
import { DemoNote, PageHeader, StatCard } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { rupiah, totals } from "@/lib/data/calc";
import { useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/admin/")({ component: AdminDash });

function AdminDash() {
  const db = useDb();
  const t = totals(db);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Admin"
        desc="Ringkasan program pendanaan dan distribusi dana."
        actions={
          <Button asChild>
            <Link to="/app/admin/distribution">Alokasikan dana</Link>
          </Button>
        }
      />
      <DemoNote />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total dana program"
          value={rupiah(t.budget)}
          hint={`${db.programs.length} program`}
          icon={<FolderKanban className="h-4 w-4" />}
        />
        <StatCard
          label="Dana dialokasikan"
          value={rupiah(t.allocated)}
          hint={`${Math.round((t.allocated / t.budget) * 100)}% dari anggaran`}
          icon={<Banknote className="h-4 w-4" />}
        />
        <StatCard
          label="Penggunaan terverifikasi"
          value={rupiah(t.verified)}
          hint={`${rupiah(t.pending)} masih diajukan`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard
          label="UMKM penerima"
          value={t.recipients}
          icon={<Building2 className="h-4 w-4" />}
        />
        <StatCard
          label="Transaksi (simulasi)"
          value={t.txCount}
          icon={<Link2 className="h-4 w-4" />}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <BarsCard
            title="Distribusi dana per program"
            data={programBars(db)}
            keys={[
              { key: "anggaran", label: "Anggaran" },
              { key: "dialokasikan", label: "Dialokasikan" },
              { key: "terverifikasi", label: "Terverifikasi" },
            ]}
          />
        </div>
        <div className="lg:col-span-2">
          <PieCard title="Penggunaan terverifikasi per kategori" data={categoryPie(db.reports)} />
        </div>
      </div>
      <div>
        <h2 className="mb-3 font-semibold">Transaksi terbaru</h2>
        <TxExplorer db={db} limit={6} />
      </div>
    </div>
  );
}
