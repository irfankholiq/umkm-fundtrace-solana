import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { PageHeader } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mockChain } from "@/lib/data/blockchain";
import { allocatedForProgram, fmtDate, rupiah, totals } from "@/lib/data/calc";
import { useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/auditor/reports")({ component: Reports });

function Reports() {
  const db = useDb();
  const t = totals(db);
  const intact = db.ledger.every((x) => mockChain.verifyTx(x));
  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Audit"
        desc="Ringkasan audit yang dapat dicetak atau disimpan sebagai PDF."
        actions={
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Cetak / Unduh PDF
          </Button>
        }
      />
      <Card>
        <CardContent className="space-y-5 p-6 text-sm">
          <div>
            <h2 className="text-lg font-bold">Laporan Audit — UMKM Fund Trace (DEMO)</h2>
            <p className="text-muted-foreground">
              Dibuat {fmtDate(new Date().toISOString())} • Sumber pencatatan: Simulasi Blockchain
            </p>
          </div>
          <dl className="grid gap-2 sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">Total dialokasikan</dt>
              <dd className="font-semibold">{rupiah(t.allocated)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Penggunaan terverifikasi</dt>
              <dd className="font-semibold">{rupiah(t.verified)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Sisa (dialokasikan − terverifikasi)</dt>
              <dd className="font-semibold">{rupiah(t.allocated - t.verified)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Laporan menunggu / terverifikasi / ditolak</dt>
              <dd className="font-semibold">
                {t.pendingCount} / {t.verifiedCount} / {t.rejectedCount}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Jumlah transaksi ledger</dt>
              <dd className="font-semibold">{t.txCount}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Integritas rantai hash</dt>
              <dd className={`font-semibold ${intact ? "text-success" : "text-destructive"}`}>
                {intact ? "Utuh (simulasi)" : "Terdeteksi perubahan"}
              </dd>
            </div>
          </dl>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                <TableHead className="text-right">Anggaran</TableHead>
                <TableHead className="text-right">Dialokasikan</TableHead>
                <TableHead className="text-right">Terverifikasi</TableHead>
                <TableHead className="text-right">Menunggu</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {db.programs.map((p) => {
                const rs = db.reports.filter((r) => r.programId === p.id);
                const s = (st: string) =>
                  rs.filter((r) => r.status === st).reduce((a, r) => a + r.amount, 0);
                return (
                  <TableRow key={p.id}>
                    <TableCell>{p.name}</TableCell>
                    <TableCell className="text-right">{rupiah(p.budget)}</TableCell>
                    <TableCell className="text-right">
                      {rupiah(allocatedForProgram(db, p.id))}
                    </TableCell>
                    <TableCell className="text-right">{rupiah(s("Terverifikasi"))}</TableCell>
                    <TableCell className="text-right">{rupiah(s("Menunggu"))}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground">
            Seluruh data adalah data demo. Kecocokan hash tidak menyatakan keaslian dokumen atau
            transaksi nyata.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
