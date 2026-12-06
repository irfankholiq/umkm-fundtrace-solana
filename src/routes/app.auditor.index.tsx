import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, CheckCircle2, Clock, FolderKanban, Link2, XCircle } from "lucide-react";
import { BarsCard } from "@/components/app/charts";
import { programBars } from "@/components/app/dash-data";
import { TxExplorer } from "@/components/app/tx-explorer";
import { DemoNote, PageHeader, StatCard } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { rupiah, totals } from "@/lib/data/calc";
import { useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/auditor/")({ component: AuditorDash });

function AuditorDash() {
  const db = useDb();
  const t = totals(db);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Auditor"
        desc="Pemeriksaan distribusi dan penggunaan dana."
        actions={
          <Button asChild>
            <Link to="/app/auditor/verify">Periksa laporan ({t.pendingCount})</Link>
          </Button>
        }
      />
      <DemoNote />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard
          label="Program diperiksa"
          value={db.programs.length}
          icon={<FolderKanban className="h-4 w-4" />}
        />
        <StatCard
          label="Dana dialokasikan"
          value={rupiah(t.allocated)}
          icon={<Banknote className="h-4 w-4" />}
        />
        <StatCard label="Transaksi" value={t.txCount} icon={<Link2 className="h-4 w-4" />} />
        <StatCard label="Menunggu" value={t.pendingCount} icon={<Clock className="h-4 w-4" />} />
        <StatCard
          label="Terverifikasi"
          value={t.verifiedCount}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard label="Ditolak" value={t.rejectedCount} icon={<XCircle className="h-4 w-4" />} />
      </div>
      <BarsCard
        title="Distribusi vs penggunaan per program"
        data={programBars(db)}
        keys={[
          { key: "dialokasikan", label: "Dialokasikan" },
          { key: "terverifikasi", label: "Terverifikasi" },
          { key: "diajukan", label: "Diajukan" },
        ]}
      />
      <div>
        <h2 className="mb-3 font-semibold">Transaksi terbaru</h2>
        <TxExplorer db={db} limit={6} />
      </div>
    </div>
  );
}
