import { Link } from "@tanstack/react-router";
import { Copy, Inbox, Link2 } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { shortHash } from "@/lib/data/calc";
import type { ReportStatus, TxType } from "@/lib/data/types";

export function SimBadge() {
  return (
    <Badge variant="sim" title="Dicatat oleh mock service, bukan jaringan blockchain nyata">
      <Link2 className="mr-1 h-3 w-3" />
      Simulasi Blockchain
    </Badge>
  );
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  const v = status === "Terverifikasi" ? "success" : status === "Ditolak" ? "danger" : "warning";
  return <Badge variant={v}>{status === "Menunggu" ? "Menunggu Verifikasi" : status}</Badge>;
}

const txLabel: Record<TxType, string> = {
  ALOKASI: "Alokasi",
  PENGGUNAAN: "Penggunaan",
  VERIFIKASI: "Verifikasi",
  PENOLAKAN: "Penolakan",
  KOREKSI: "Koreksi",
};
export function TxTypeBadge({ type }: { type: TxType }) {
  const v =
    type === "ALOKASI"
      ? "default"
      : type === "PENOLAKAN"
        ? "danger"
        : type === "VERIFIKASI"
          ? "success"
          : type === "KOREKSI"
            ? "warning"
            : "secondary";
  return <Badge variant={v}>{txLabel[type]}</Badge>;
}

export function Hash({ value, to }: { value?: string | undefined; to?: string }) {
  if (!value) return <span className="text-muted-foreground">-</span>;
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs">
      {to ? (
        <Link to="/app/tx/$id" params={{ id: to }} className="text-primary hover:underline">
          {shortHash(value)}
        </Link>
      ) : (
        shortHash(value)
      )}
      <button
        aria-label="Salin hash"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => {
          navigator.clipboard?.writeText(value);
          toast.success("Hash disalin");
        }}
      >
        <Copy className="h-3 w-3" />
      </button>
    </span>
  );
}

export function PageHeader({
  title,
  desc,
  actions,
}: {
  title: string;
  desc?: string | undefined;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          {icon && (
            <span className="rounded-md bg-accent p-1.5 text-accent-foreground">{icon}</span>
          )}
        </div>
        <p className="mt-2 text-xl font-bold tracking-tight 2xl:text-2xl">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted-foreground">
      <Inbox className="h-8 w-8" />
      {text}
    </div>
  );
}

export function DemoNote() {
  return (
    <p className="rounded-md border border-dashed bg-muted px-3 py-2 text-xs text-muted-foreground">
      Seluruh data adalah <b>data demo</b>. Pencatatan transaksi menggunakan{" "}
      <b>simulasi blockchain</b>; tidak ada uang atau transaksi publik yang nyata.
    </p>
  );
}
