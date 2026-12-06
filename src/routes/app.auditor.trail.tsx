import { createFileRoute, Link } from "@tanstack/react-router";
import { TxExplorer } from "@/components/app/tx-explorer";
import { PageHeader, StatusBadge, TxTypeBadge } from "@/components/app/ui-bits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtDate, rupiah } from "@/lib/data/calc";
import { useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/auditor/trail")({ component: Trail });

function Trail() {
  const db = useDb();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Trail"
        desc="Seluruh transaksi dan perjalanan dana dari alokasi hingga penggunaan."
      />
      <Tabs defaultValue="tx">
        <TabsList>
          <TabsTrigger value="tx">Transaksi</TabsTrigger>
          <TabsTrigger value="journey">Perjalanan dana</TabsTrigger>
          <TabsTrigger value="log">Log aktivitas</TabsTrigger>
        </TabsList>
        <TabsContent value="tx">
          <TxExplorer db={db} />
        </TabsContent>
        <TabsContent value="journey" className="grid gap-4 md:grid-cols-2">
          {db.allocations.map((a) => {
            const tx = db.ledger.find((t) => t.id === a.txId)!;
            const u = db.umkms.find((x) => x.id === a.umkmId)!;
            const reps = db.reports.filter((r) => r.allocationTxId === a.txId);
            return (
              <Card key={a.txId}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">
                    {u.name}{" "}
                    <span className="font-mono text-xs text-muted-foreground">{u.pseudoId}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ol className="relative space-y-3 border-l pl-4 text-sm">
                    <li>
                      <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
                      <div className="flex items-center gap-2">
                        <TxTypeBadge type="ALOKASI" />
                        <Link
                          to="/app/tx/$id"
                          params={{ id: tx.id }}
                          className="font-mono text-xs text-primary"
                        >
                          {tx.id}
                        </Link>
                      </div>
                      <div>
                        {rupiah(tx.amount)} • {fmtDate(tx.timestamp)}
                      </div>
                    </li>
                    {reps.map((r) => (
                      <li key={r.id}>
                        <span
                          className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full ${r.status === "Terverifikasi" ? "bg-success" : r.status === "Ditolak" ? "bg-destructive" : "bg-warning"}`}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <TxTypeBadge type="PENGGUNAAN" />
                          <Link
                            to="/app/tx/$id"
                            params={{ id: r.txId }}
                            className="font-mono text-xs text-primary"
                          >
                            {r.txId}
                          </Link>
                          <StatusBadge status={r.status} />
                        </div>
                        <div>
                          {r.category} • {rupiah(r.amount)}
                        </div>
                      </li>
                    ))}
                    {reps.length === 0 && (
                      <li className="text-muted-foreground">Belum ada penggunaan.</li>
                    )}
                  </ol>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
        <TabsContent value="log">
          <Card>
            <CardContent className="divide-y p-0">
              {db.audit
                .slice()
                .reverse()
                .map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:items-center sm:gap-4"
                  >
                    <span className="w-40 shrink-0 text-xs text-muted-foreground">
                      {fmtDate(l.timestamp)}
                    </span>
                    <span className="w-36 shrink-0 text-xs font-medium">{l.actorName}</span>
                    <span className="font-medium">{l.action}</span>
                    <span className="font-mono text-xs text-muted-foreground">{l.entityId}</span>
                    <span className="text-xs text-muted-foreground">{l.detail}</span>
                  </div>
                ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
