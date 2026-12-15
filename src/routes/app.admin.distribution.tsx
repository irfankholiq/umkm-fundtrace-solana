import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ChainBadge, ChainModeSwitch, Hash, PageHeader } from "@/components/app/ui-bits";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { allocatedForProgram, rupiah, validateAllocation } from "@/lib/data/calc";
import { getPhantomProvider } from "@/lib/data/solana";
import { api, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/admin/distribution")({ component: Distribution });

function Distribution() {
  const db = useDb();
  const [programId, setProgramId] = useState("");
  const [umkmId, setUmkmId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [useSolana, setUseSolana] = useState(() => Boolean(getPhantomProvider()));
  const [doneTx, setDoneTx] = useState<string | null>(null);
  const p = db.programs.find((x) => x.id === programId);
  const u = db.umkms.find((x) => x.id === umkmId);
  const left = p ? p.budget - allocatedForProgram(db, p.id) : 0;
  const err = programId && amount ? validateAllocation(db, programId, Number(amount)) : null;

  const review = () => {
    if (!p || !u) return void toast.error("Pilih program dan UMKM.");
    const e = validateAllocation(db, p.id, Number(amount));
    if (e) return void toast.error(e);
    setConfirm(true);
  };
  const submit = async () => {
    setSubmitting(true);
    try {
      const r = await api.allocateOnChain(
        { programId, umkmId, amount: Number(amount), note },
        useSolana,
      );
      setConfirm(false);
      if (!r.ok) return void toast.error(r.error);
      toast.success(
        r.source === "SOLANA_DEVNET"
          ? "Alokasi dana tercatat di Solana Devnet!"
          : "Alokasi dana tercatat (simulasi)",
      );
      setDoneTx(r.id);
      setAmount("");
      setNote("");
    } finally {
      setSubmitting(false);
    }
  };
  const tx = doneTx ? db.ledger.find((t) => t.id === doneTx) : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Distribusi Dana" desc="Alokasikan dana program kepada UMKM penerima." />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Form alokasi</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Program</Label>
              <Select
                value={programId}
                onValueChange={(v) => {
                  setProgramId(v);
                  setUmkmId("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih program" />
                </SelectTrigger>
                <SelectContent>
                  {db.programs
                    .filter((x) => x.status === "Aktif")
                    .map((x) => (
                      <SelectItem key={x.id} value={x.id}>
                        {x.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {p && (
                <p className="text-xs text-muted-foreground">
                  Sisa anggaran: <b>{rupiah(left)}</b>
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>UMKM penerima</Label>
              <Select value={umkmId} onValueChange={setUmkmId} disabled={!p}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih UMKM" />
                </SelectTrigger>
                <SelectContent>
                  {db.umkms
                    .filter((x) => x.programId === programId)
                    .map((x) => (
                      <SelectItem key={x.id} value={x.id}>
                        {x.id} — {x.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Nominal (Rp)</Label>
              <Input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              {err && <p className="text-xs text-destructive">{err}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Keterangan alokasi</Label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Pencairan tahap 1"
              />
            </div>
            <ChainModeSwitch useSolana={useSolana} onChange={setUseSolana} />
            <Button onClick={review} disabled={!!err || submitting}>
              Tinjau &amp; konfirmasi
            </Button>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Hasil pencatatan</CardTitle>
          </CardHeader>
          <CardContent>
            {tx ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2 font-semibold text-success">
                  <CheckCircle2 className="h-5 w-5" /> {tx.status}
                </div>
                <ChainBadge source={tx.source} explorerUrl={tx.explorerUrl} />
                <dl className="space-y-2">
                  <div>
                    <dt className="text-muted-foreground">Transaction ID</dt>
                    <dd className="font-mono">{tx.id}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Nominal</dt>
                    <dd>{rupiah(tx.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Penerima (pseudonim)</dt>
                    <dd className="font-mono">{tx.recipientPseudoId}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {tx.source === "SOLANA_DEVNET"
                        ? "Signature Solana Devnet"
                        : "Tx hash (simulasi)"}
                    </dt>
                    <dd>
                      <Hash value={tx.txHash} explorerUrl={tx.explorerUrl} />
                    </dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/tx/$id" params={{ id: tx.id }}>
                      Lihat detail
                    </Link>
                  </Button>
                  {tx.explorerUrl && (
                    <Button asChild size="sm">
                      <a href={tx.explorerUrl} target="_blank" rel="noopener noreferrer">
                        Solana Explorer <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Signature transaksi Solana Devnet (atau hash simulasi) akan tampil di sini setelah
                konfirmasi.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
      <AlertDialog open={confirm} onOpenChange={(o) => !submitting && setConfirm(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi alokasi</AlertDialogTitle>
            <AlertDialogDescription>
              Transaksi yang sudah dicatat tidak dapat diedit atau dihapus.{" "}
              {useSolana
                ? "Phantom Wallet akan terbuka untuk menandatangani catatan ke Solana Devnet."
                : "Koreksi dilakukan dengan transaksi koreksi baru."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <dl className="grid grid-cols-2 gap-2 rounded-md bg-muted p-3 text-sm">
            <dt className="text-muted-foreground">Program</dt>
            <dd>{p?.name}</dd>
            <dt className="text-muted-foreground">UMKM</dt>
            <dd>{u?.name}</dd>
            <dt className="text-muted-foreground">Nominal</dt>
            <dd className="font-semibold">{rupiah(Number(amount))}</dd>
            <dt className="text-muted-foreground">Sisa anggaran setelah</dt>
            <dd>{rupiah(left - Number(amount))}</dd>
            <dt className="text-muted-foreground">Jaringan</dt>
            <dd>{useSolana ? "Solana Devnet (Phantom)" : "Simulasi Lokal"}</dd>
          </dl>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Batal</AlertDialogCancel>
            <Button onClick={submit} disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Memproses di Solana..." : "Konfirmasi & catat"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
