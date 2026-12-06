import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui-bits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  allocatedForUmkm,
  availableToSubmit,
  remainingForUmkm,
  rupiah,
  usageForUmkm,
} from "@/lib/data/calc";
import { useAccount, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/umkm/funds")({ component: Funds });

function Funds() {
  const db = useDb();
  const id = useAccount()!.umkmId!;
  const progIds = [
    ...new Set(
      db.allocations
        .filter((a) => a.umkmId === id)
        .map((a) => db.ledger.find((t) => t.id === a.txId)!.programId),
    ),
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Dana Saya" desc="Program yang Anda ikuti beserta status dana." />
      {progIds.length === 0 && (
        <p className="text-sm text-muted-foreground">Belum ada alokasi dana.</p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {progIds.map((pid) => {
          const p = db.programs.find((x) => x.id === pid)!;
          const al = allocatedForUmkm(db, id, pid);
          const u = usageForUmkm(db, id, pid);
          return (
            <Card key={pid}>
              <CardHeader>
                <CardTitle className="text-base">{p.name}</CardTitle>
                <p className="font-mono text-xs text-muted-foreground">{p.id}</p>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <Progress value={al ? (u.verified / al) * 100 : 0} />
                <dl className="grid grid-cols-2 gap-2">
                  <dt className="text-muted-foreground">Dialokasikan</dt>
                  <dd className="text-right font-semibold">{rupiah(al)}</dd>
                  <dt className="text-muted-foreground">Diajukan (menunggu)</dt>
                  <dd className="text-right">{rupiah(u.pending)}</dd>
                  <dt className="text-muted-foreground">Terverifikasi</dt>
                  <dd className="text-right text-success">{rupiah(u.verified)}</dd>
                  <dt className="text-muted-foreground">Ditolak (tidak dihitung)</dt>
                  <dd className="text-right text-destructive">{rupiah(u.rejected)}</dd>
                  <dt className="text-muted-foreground">Saldo tersisa</dt>
                  <dd className="text-right font-semibold">
                    {rupiah(remainingForUmkm(db, id, pid))}
                  </dd>
                  <dt className="text-muted-foreground">Dapat diajukan</dt>
                  <dd className="text-right">{rupiah(availableToSubmit(db, id, pid))}</dd>
                </dl>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
