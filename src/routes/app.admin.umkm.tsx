import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Empty, PageHeader } from "@/components/app/ui-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { allocatedForUmkm, remainingForUmkm, rupiah } from "@/lib/data/calc";
import { api, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/admin/umkm")({ component: UmkmPage });

function UmkmPage() {
  const db = useDb();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [sector, setSector] = useState("Kuliner");
  const [programId, setProgramId] = useState("");
  const list = db.umkms.filter((u) =>
    (u.id + u.name + u.pseudoId).toLowerCase().includes(q.toLowerCase()),
  );
  const save = () => {
    const r = api.addUmkm({ name, sector, programId });
    if (!r.ok) return void toast.error(r.error);
    toast.success(`UMKM ${r.id} ditambahkan`);
    setOpen(false);
    setName("");
  };
  return (
    <div className="space-y-6">
      <PageHeader
        title="Data UMKM"
        desc="UMKM dummy penerima dana. Hanya ID pseudonim yang dicatat di ledger."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Tambah UMKM
          </Button>
        }
      />
      <Card>
        <div className="border-b p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Cari UMKM…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <CardContent className="p-0">
          {list.length === 0 ? (
            <Empty text="UMKM tidak ditemukan." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Nama usaha (demo)</TableHead>
                  <TableHead>ID pseudonim</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead className="text-right">Dialokasikan</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-mono text-xs">{u.id}</TableCell>
                    <TableCell>
                      <div className="font-medium">{u.name}</div>
                      <div className="text-xs text-muted-foreground">{u.sector}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{u.pseudoId}</TableCell>
                    <TableCell className="text-sm">
                      {db.programs.find((p) => p.id === u.programId)?.name}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {rupiah(allocatedForUmkm(db, u.id))}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {rupiah(remainingForUmkm(db, u.id))}
                    </TableCell>
                    <TableCell>
                      <Badge variant={allocatedForUmkm(db, u.id) > 0 ? "success" : "secondary"}>
                        {allocatedForUmkm(db, u.id) > 0 ? "Menerima dana" : "Belum dialokasi"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah UMKM dummy</DialogTitle>
            <DialogDescription>
              Jangan gunakan nama, kontak, atau identitas nyata.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nama usaha</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Keripik Senang Demo"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Sektor</Label>
                <Select value={sector} onValueChange={setSector}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Kuliner", "Fesyen", "Kerajinan", "Agribisnis", "Jasa"].map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Program</Label>
                <Select value={programId} onValueChange={setProgramId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih" />
                  </SelectTrigger>
                  <SelectContent>
                    {db.programs.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button onClick={save}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
