import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CATEGORIES } from "@/components/app/dash-data";
import { Empty, Hash, PageHeader, StatusBadge } from "@/components/app/ui-bits";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { availableToSubmit, rupiah, validateUsage } from "@/lib/data/calc";
import { api, useAccount, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/umkm/usage")({ component: Usage });

function Usage() {
  const db = useDb();
  const id = useAccount()!.umkmId!;
  const me = db.umkms.find((u) => u.id === id)!;
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [docName, setDocName] = useState("");
  const [confirm, setConfirm] = useState(false);
  const pid = me.programId;
  const avail = availableToSubmit(db, id, pid);
  const err = amount ? validateUsage(db, id, pid, Number(amount)) : null;
  const mine = db.reports
    .filter((r) => r.umkmId === id)
    .slice()
    .reverse();

  const review = () => {
    if (!category) return void toast.error("Pilih kategori pengeluaran.");
    if (!docName) return void toast.error("Lampirkan bukti penggunaan dana.");
    const e = validateUsage(db, id, pid, Number(amount));
    if (e) return void toast.error(e);
    setConfirm(true);
  };
  const submit = () => {
    setConfirm(false);
    const r = api.submitUsage({
      programId: pid,
      category,
      amount: Number(amount),
      date,
      note,
      docName,
    });
    if (!r.ok) return void toast.error(r.error);
    toast.success(`Laporan ${r.id} diajukan, menunggu verifikasi auditor`);
    setAmount("");
    setNote("");
    setDocName("");
    setCategory("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penggunaan Dana"
        desc="Catat penggunaan dana beserta bukti nota (dummy)."
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Laporan baru</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>Program</Label>
              <Input value={db.programs.find((p) => p.id === pid)?.name} disabled />
              <p className="text-xs text-muted-foreground">
                Dapat diajukan: <b>{rupiah(avail)}</b>
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Kategori pengeluaran</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kategori" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nominal (Rp)</Label>
                <Input
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
            {err && <p className="text-xs text-destructive">{err}</p>}
            <div className="space-y-1.5">
              <Label>Keterangan</Label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Bukti (invoice/nota dummy)</Label>
              <Input
                type="file"
                accept=".pdf,.png,.jpg"
                onChange={(e) => setDocName(e.target.files?.[0]?.name ?? "")}
              />
              <p className="text-xs text-muted-foreground">
                File tidak diunggah ke blockchain; hanya hash bukti yang dicatat.
              </p>
            </div>
            <Button onClick={review} disabled={!!err} className="w-full">
              Ajukan laporan
            </Button>
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Laporan saya</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {mine.length === 0 ? (
              <Empty text="Belum ada laporan." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead className="text-right">Nominal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tx</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mine.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs">
                        {r.id}
                        <div className="text-muted-foreground">{r.date}</div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {r.category}
                        {r.rejectReason && (
                          <div className="text-xs text-destructive">Alasan: {r.rejectReason}</div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        {rupiah(r.amount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={r.status} />
                      </TableCell>
                      <TableCell>
                        <Link
                          to="/app/tx/$id"
                          params={{ id: r.txId }}
                          className="font-mono text-xs text-primary hover:underline"
                        >
                          {r.txId}
                        </Link>
                        <div>
                          <Hash value={db.ledger.find((t) => t.id === r.txId)?.txHash} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ajukan laporan penggunaan?</AlertDialogTitle>
            <AlertDialogDescription>
              {category} • {rupiah(Number(amount))} • {docName}. Laporan akan menunggu verifikasi
              auditor dan tidak dapat diubah.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={submit}>Ajukan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
