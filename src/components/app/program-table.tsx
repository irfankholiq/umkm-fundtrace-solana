import { Eye, Pencil, Plus, Search } from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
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
import { allocatedForProgram, fmtDate, rupiah } from "@/lib/data/calc";
import { api, useDb } from "@/lib/data/store";
import type { DbState, Program, ProgramStatus } from "@/lib/data/types";

export function ProgramTable({
  db,
  onEdit,
  onView,
}: {
  db: DbState;
  onEdit?: (p: Program) => void;
  onView: (p: Program) => void;
}) {
  const [q, setQ] = useState("");
  const list = db.programs.filter((p) => (p.id + p.name).toLowerCase().includes(q.toLowerCase()));
  return (
    <Card>
      <div className="border-b p-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Cari ID atau nama program…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      <CardContent className="p-0">
        {list.length === 0 ? (
          <Empty text="Program tidak ditemukan." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Nama program</TableHead>
                <TableHead className="text-right">Anggaran</TableHead>
                <TableHead>Dialokasikan</TableHead>
                <TableHead>Penerima</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((p) => {
                const a = allocatedForProgram(db, p.id);
                const n = new Set(
                  db.allocations
                    .filter((x) => db.ledger.find((t) => t.id === x.txId)?.programId === p.id)
                    .map((x) => x.umkmId),
                ).size;
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.id}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {rupiah(p.budget)}
                    </TableCell>
                    <TableCell className="min-w-40">
                      <div className="text-sm">{rupiah(a)}</div>
                      <Progress value={(a / p.budget) * 100} className="mt-1 h-1.5" />
                    </TableCell>
                    <TableCell>{n}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          p.status === "Aktif"
                            ? "success"
                            : p.status === "Draft"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Detail"
                        onClick={() => onView(p)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {onEdit && (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Edit"
                          onClick={() => onEdit(p)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function ProgramDetail({
  db,
  p,
  onClose,
}: {
  db: DbState;
  p: Program | null;
  onClose: () => void;
}) {
  if (!p) return null;
  const a = allocatedForProgram(db, p.id);
  const umkms = db.umkms.filter((u) => u.programId === p.id);
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{p.name}</DialogTitle>
          <DialogDescription>
            {p.id} • dibuat {fmtDate(p.createdAt)}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{p.description}</p>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Anggaran</dt>
            <dd className="font-semibold">{rupiah(p.budget)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Dialokasikan</dt>
            <dd className="font-semibold">{rupiah(a)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Sisa anggaran</dt>
            <dd className="font-semibold">{rupiah(p.budget - a)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-semibold">{p.status}</dd>
          </div>
        </dl>
        <div>
          <p className="mb-1 text-sm font-medium">UMKM terdaftar</p>
          <ul className="text-sm text-muted-foreground">
            {umkms.map((u) => (
              <li key={u.id}>
                {u.id} — {u.name}
              </li>
            ))}
            {umkms.length === 0 && <li>Belum ada.</li>}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
