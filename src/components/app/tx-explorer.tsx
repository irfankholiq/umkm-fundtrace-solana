import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { fmtDate, rupiah } from "@/lib/data/calc";
import type { DbState, LedgerTx, ReportStatus } from "@/lib/data/types";
import { ChainBadge, Empty, Hash, StatusBadge, TxTypeBadge } from "./ui-bits";

export function umkmOfTx(db: DbState, tx: LedgerTx) {
  return db.umkms.find((u) => u.pseudoId === tx.recipientPseudoId);
}
export function reportOfTx(db: DbState, tx: LedgerTx) {
  return db.reports.find(
    (r) => r.txId === tx.id || (tx.refTxId && r.txId === tx.refTxId && tx.type !== "PENGGUNAAN"),
  );
}

const ALL = "__all";

export function TxExplorer({
  db,
  umkmId,
  showUmkm = true,
  limit,
}: {
  db: DbState;
  umkmId?: string;
  showUmkm?: boolean;
  limit?: number;
}) {
  const [program, setProgram] = useState(ALL);
  const [umkm, setUmkm] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [order, setOrder] = useState<"desc" | "asc">("desc");

  const rows = useMemo(() => {
    const pseudo = umkmId
      ? db.umkms.find((u) => u.id === umkmId)?.pseudoId
      : umkm !== ALL
        ? db.umkms.find((u) => u.id === umkm)?.pseudoId
        : undefined;
    let list = db.ledger.filter(
      (t) =>
        (!pseudo || t.recipientPseudoId === pseudo) &&
        (program === ALL || t.programId === program) &&
        (type === ALL || t.type === type) &&
        (!from || t.timestamp.slice(0, 10) >= from) &&
        (!to || t.timestamp.slice(0, 10) <= to) &&
        (status === ALL || reportOfTx(db, t)?.status === status),
    );
    list = [...list].sort(
      (a, b) => (order === "asc" ? 1 : -1) * a.timestamp.localeCompare(b.timestamp),
    );
    return limit ? list.slice(0, limit) : list;
  }, [db, umkmId, umkm, program, type, status, from, to, order, limit]);

  const programs = umkmId
    ? db.programs.filter((p) => db.umkms.find((u) => u.id === umkmId)?.programId === p.id)
    : db.programs;

  return (
    <Card>
      {!limit && (
        <div className="grid gap-2 border-b p-4 sm:grid-cols-2 lg:grid-cols-7">
          <Sel
            value={program}
            onChange={setProgram}
            label="Semua program"
            items={programs.map((p) => [p.id, p.name])}
          />
          {!umkmId && (
            <Sel
              value={umkm}
              onChange={setUmkm}
              label="Semua UMKM"
              items={db.umkms.map((u) => [u.id, u.name])}
            />
          )}
          <Sel
            value={type}
            onChange={setType}
            label="Semua jenis"
            items={[
              ["ALOKASI", "Alokasi"],
              ["PENGGUNAAN", "Penggunaan"],
              ["VERIFIKASI", "Verifikasi"],
              ["PENOLAKAN", "Penolakan"],
              ["KOREKSI", "Koreksi"],
            ]}
          />
          <Sel
            value={status}
            onChange={setStatus}
            label="Semua status laporan"
            items={(["Menunggu", "Terverifikasi", "Ditolak"] as ReportStatus[]).map((s) => [s, s])}
          />
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            aria-label="Dari tanggal"
          />
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-label="Sampai tanggal"
          />
          <Sel
            value={order}
            onChange={(v) => setOrder(v as "asc" | "desc")}
            label=""
            items={[
              ["desc", "Terbaru dulu"],
              ["asc", "Terlama dulu"],
            ]}
            noAll
          />
        </div>
      )}
      <CardContent className="p-0">
        {rows.length === 0 ? (
          <Empty text="Tidak ada transaksi yang cocok dengan filter." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Waktu</TableHead>
                <TableHead>Jenis</TableHead>
                {showUmkm && <TableHead>Penerima</TableHead>}
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tx Hash</TableHead>
                <TableHead>Sumber</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => {
                const rep = t.type === "PENGGUNAAN" ? reportOfTx(db, t) : undefined;
                return (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link
                        to="/app/tx/$id"
                        params={{ id: t.id }}
                        className="whitespace-nowrap font-mono text-xs font-semibold text-primary hover:underline"
                      >
                        {t.id}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      {fmtDate(t.timestamp)}
                    </TableCell>
                    <TableCell>
                      <TxTypeBadge type={t.type} />
                    </TableCell>
                    {showUmkm && (
                      <TableCell className="text-xs">
                        <div>{umkmOfTx(db, t)?.name}</div>
                        <div className="font-mono text-muted-foreground">{t.recipientPseudoId}</div>
                      </TableCell>
                    )}
                    <TableCell className="whitespace-nowrap text-right font-medium">
                      {t.amount ? rupiah(t.amount) : "-"}
                    </TableCell>
                    <TableCell>
                      {rep ? (
                        <StatusBadge status={rep.status} />
                      ) : (
                        <span className="text-xs text-muted-foreground">Tercatat</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Hash value={t.txHash} explorerUrl={t.explorerUrl} />
                    </TableCell>
                    <TableCell>
                      <ChainBadge source={t.source} explorerUrl={t.explorerUrl} />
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

function Sel({
  value,
  onChange,
  label,
  items,
  noAll,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  items: string[][];
  noAll?: boolean;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {!noAll && <SelectItem value={ALL}>{label}</SelectItem>}
        {items.map(([v, l]) => (
          <SelectItem key={v} value={v!}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
