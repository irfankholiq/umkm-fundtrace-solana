import { createFileRoute } from "@tanstack/react-router";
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

import { ProgramDetail, ProgramTable } from "@/components/app/program-table";

export const Route = createFileRoute("/app/admin/programs")({ component: Programs });

function Programs() {
  const db = useDb();
  const [edit, setEdit] = useState<Program | "new" | null>(null);
  const [view, setView] = useState<Program | null>(null);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Program Pendanaan"
        desc="Kelola program dan anggaran."
        actions={
          <Button onClick={() => setEdit("new")}>
            <Plus className="h-4 w-4" /> Tambah program
          </Button>
        }
      />
      <ProgramTable db={db} onEdit={setEdit} onView={setView} />
      {edit && (
        <ProgramForm db={db} program={edit === "new" ? null : edit} onClose={() => setEdit(null)} />
      )}
      <ProgramDetail db={db} p={view} onClose={() => setView(null)} />
    </div>
  );
}

function ProgramForm({
  db,
  program,
  onClose,
}: {
  db: DbState;
  program: Program | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(program?.name ?? "");
  const [description, setDesc] = useState(program?.description ?? "");
  const [budget, setBudget] = useState(program ? String(program.budget) : "");
  const [status, setStatus] = useState<ProgramStatus>(program?.status ?? "Aktif");
  const submit = () => {
    const data = { name, description, budget: Number(budget), status };
    const r = program
      ? api.updateProgram(program.id, data, allocatedForProgram(db, program.id))
      : api.createProgram(data);
    if (!r.ok) return void toast.error(r.error);
    toast.success(program ? "Program diperbarui" : `Program ${r.id} dibuat`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{program ? "Edit program" : "Program baru"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nama program</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Deskripsi</Label>
            <Textarea value={description} onChange={(e) => setDesc(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Total anggaran (Rp)</Label>
              <Input
                type="number"
                min={1}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as ProgramStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Aktif", "Draft", "Selesai"].map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={submit}>Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
