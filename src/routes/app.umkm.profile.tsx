import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui-bits";
import { Card, CardContent } from "@/components/ui/card";
import { useAccount, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/umkm/profile")({
  component: function Page() {
    const db = useDb();
    const acc = useAccount()!;
    const u = db.umkms.find((x) => x.id === acc.umkmId)!;
    const rows: [string, string][] = [
      ["ID UMKM", u.id],
      ["Nama usaha (demo)", u.name],
      ["Sektor", u.sector],
      ["Program", db.programs.find((p) => p.id === u.programId)?.name ?? "-"],
      ["Email demo", acc.email],
      ["ID pseudonim di ledger", u.pseudoId],
    ];
    return (
      <div>
        <PageHeader
          title="Profil Demo"
          desc="Data profil disimpan off-chain. Ledger hanya mencatat ID pseudonim."
        />
        <Card>
          <CardContent className="p-5">
            <dl className="grid gap-3 sm:grid-cols-[220px_1fr]">
              {rows.map(([k, v]) => [
                <dt key={k} className="text-sm text-muted-foreground">
                  {k}
                </dt>,
                <dd key={k + "v"} className="font-medium">
                  {v}
                </dd>,
              ])}
            </dl>
          </CardContent>
        </Card>
      </div>
    );
  },
});
