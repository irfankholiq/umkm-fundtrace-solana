import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, FileText, ShieldAlert, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Hash, PageHeader, SimBadge, StatusBadge } from "@/components/app/ui-bits";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { simHash } from "@/lib/data/blockchain";
import { fmtDate, rupiah } from "@/lib/data/calc";
import { api, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/auditor/verify/$id")({ component: VerifyDetail });

function VerifyDetail() {
  const { id } = Route.useParams();
  const db = useDb();
  const [reason, setReason] = useState("");
  const [action, setAction] = useState<"Terverifikasi" | "Ditolak" | null>(null);
  const [checked, setChecked] = useState<boolean | null>(null);
  const r = db.reports.find((x) => x.id === id);
  if (!r)
    return (
      <p className="text-sm text-muted-foreground">
        Laporan tidak ditemukan.{" "}
        <Link to="/app/auditor/verify" className="text-primary">
          Kembali
        </Link>
      </p>
    );
  const u = db.umkms.find((x) => x.id === r.umkmId)!;
  const tx = db.ledger.find((t) => t.id === r.txId)!;
  const logs = db.audit.filter((l) => l.entityId === r.id);

  const doIt = () => {
    if (!action) return;
    const res = api.review(r.id, action, reason);
    setAction(null);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`Laporan ${action === "Terverifikasi" ? "diverifikasi" : "ditolak"} • ${res.id}`);
  };

  return (
    <div className="space-y-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/app/auditor/verify">Verifikasi Dokumen</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{r.id}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <PageHeader
        title={`Laporan ${r.id}`}
        desc={`${u.name} • ${db.programs.find((p) => p.id === r.programId)?.name}`}
        actions={<StatusBadge status={r.status} />}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detail laporan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <dl className="grid grid-cols-[140px_1fr] gap-2">
              <dt className="text-muted-foreground">Nominal</dt>
              <dd className="font-semibold">{rupiah(r.amount)}</dd>
              <dt className="text-muted-foreground">Kategori</dt>
              <dd>{r.category}</dd>
              <dt className="text-muted-foreground">Tanggal</dt>
              <dd>{r.date}</dd>
              <dt className="text-muted-foreground">Keterangan</dt>
              <dd>{r.note || "-"}</dd>
              <dt className="text-muted-foreground">Alokasi rujukan</dt>
              <dd>
                <Link
                  to="/app/tx/$id"
                  params={{ id: r.allocationTxId }}
                  className="font-mono text-primary"
                >
                  {r.allocationTxId}
                </Link>
              </dd>
              <dt className="text-muted-foreground">Transaksi</dt>
              <dd>
                <Link to="/app/tx/$id" params={{ id: tx.id }} className="font-mono text-primary">
                  {tx.id}
                </Link>
              </dd>
              {r.rejectReason && (
                <>
                  <dt className="text-muted-foreground">Alasan tolak</dt>
                  <dd className="text-destructive">{r.rejectReason}</dd>
                </>
              )}
            </dl>
            <div className="rounded-lg border bg-muted p-4">
              <div className="mb-2 flex items-center gap-2 font-medium">
                <FileText className="h-4 w-4" /> {r.docName}{" "}
                <span className="text-xs text-muted-foreground">(pratinjau dummy)</span>
              </div>
              <pre className="whitespace-pre-wrap font-mono text-xs text-muted-foreground">
                {r.docContent}
              </pre>
            </div>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                Pencocokan hash <SimBadge />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Hash dokumen (off-chain)</p>
                <Hash value={r.docHash} />
              </div>
              <div>
                <p className="text-muted-foreground">Hash tercatat di ledger</p>
                <Hash value={tx.docHash} />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setChecked(simHash(r.docContent) === tx.docHash)}
              >
                Hitung ulang &amp; cocokkan
              </Button>
              {checked !== null &&
                (checked ? (
                  <p className="flex items-center gap-2 text-success">
                    <CheckCircle2 className="h-4 w-4" /> Hash cocok — dokumen tidak berubah sejak
                    dicatat.
                  </p>
                ) : (
                  <p className="flex items-center gap-2 text-destructive">
                    <ShieldAlert className="h-4 w-4" /> Hash tidak cocok — dokumen mungkin diubah.
                  </p>
                ))}
              <p className="text-xs text-muted-foreground">
                Kecocokan hash hanya membuktikan dokumen tidak berubah, bukan keaslian nota atau
                transaksi nyata.
              </p>
            </CardContent>
          </Card>
          {r.status === "Menunggu" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Keputusan auditor</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Catatan / alasan (wajib jika ditolak)</Label>
                  <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => setAction("Terverifikasi")}>
                    <CheckCircle2 className="h-4 w-4" /> Verifikasi
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() =>
                      reason.trim().length < 5
                        ? toast.error("Alasan penolakan minimal 5 karakter.")
                        : setAction("Ditolak")
                    }
                  >
                    <XCircle className="h-4 w-4" /> Tolak
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Riwayat status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {logs.map((l) => (
                <div key={l.id} className="flex justify-between gap-2">
                  <span>
                    {l.action} <span className="text-muted-foreground">— {l.actorName}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {fmtDate(l.timestamp)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
      <AlertDialog open={!!action} onOpenChange={(o) => !o && setAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {action === "Terverifikasi" ? "Verifikasi laporan?" : "Tolak laporan?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Keputusan dicatat ke audit log dan ledger simulasi, dan tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={doIt}>Konfirmasi</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
