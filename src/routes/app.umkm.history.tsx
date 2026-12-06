import { createFileRoute } from "@tanstack/react-router";
import { TxExplorer } from "@/components/app/tx-explorer";
import { PageHeader } from "@/components/app/ui-bits";
import { useAccount, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/umkm/history")({
  component: function Page() {
    const db = useDb();
    const id = useAccount()!.umkmId!;
    return (
      <div>
        <PageHeader
          title="Riwayat Transaksi"
          desc="Seluruh alokasi dan penggunaan dana milik usaha Anda."
        />
        <TxExplorer db={db} umkmId={id} showUmkm={false} />
      </div>
    );
  },
});
