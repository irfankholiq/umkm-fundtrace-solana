import { createFileRoute } from "@tanstack/react-router";
import { TxExplorer } from "@/components/app/tx-explorer";
import { PageHeader } from "@/components/app/ui-bits";
import { useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/admin/transactions")({
  component: function Page() {
    const db = useDb();
    return (
      <div>
        <PageHeader
          title="Riwayat Transaksi"
          desc="Semua alokasi, penggunaan, verifikasi, dan koreksi. Klik ID untuk detail atau membuat koreksi."
        />
        <TxExplorer db={db} />
      </div>
    );
  },
});
