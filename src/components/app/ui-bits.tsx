import { Link } from "@tanstack/react-router";
import { Copy, ExternalLink, Inbox, Link2, Wallet } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { shortHash } from "@/lib/data/calc";
import { getPhantomProvider } from "@/lib/data/solana";
import type { ReportStatus, TxSource, TxType } from "@/lib/data/types";

export function SimBadge() {
  return (
    <Badge variant="sim" title="Dicatat oleh mock service, bukan jaringan blockchain nyata">
      <Link2 className="mr-1 h-3 w-3" />
      Simulasi Blockchain
    </Badge>
  );
}

export function ChainBadge({
  source,
  explorerUrl,
}: {
  source?: TxSource | undefined;
  explorerUrl?: string | undefined;
}) {
  if (source === "SOLANA_DEVNET") {
    const content = (
      <Badge
        variant="success"
        className="font-mono text-[10px] uppercase tracking-wide"
        title="Tercatat langsung di Solana Devnet"
      >
        <Link2 className="mr-1 h-3 w-3" />
        Solana Devnet
        {explorerUrl && <ExternalLink className="ml-1 h-2.5 w-2.5" />}
      </Badge>
    );
    return explorerUrl ? (
      <a href={explorerUrl} target="_blank" rel="noopener noreferrer" className="inline-flex">
        {content}
      </a>
    ) : (
      content
    );
  }
  return <SimBadge />;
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

export function Hash({
  value,
  to,
  explorerUrl,
}: {
  value?: string | undefined;
  to?: string;
  explorerUrl?: string | undefined;
}) {
  if (!value) return <span className="text-muted-foreground">-</span>;
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs">
      {to ? (
        <Link to="/app/tx/$id" params={{ id: to }} className="text-primary hover:underline">
          {shortHash(value)}
        </Link>
      ) : explorerUrl ? (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
          title="Cari di Solana Explorer (Devnet)"
        >
          {shortHash(value)}
        </a>
      ) : (
        shortHash(value)
      )}
      <button
        type="button"
        aria-label="Salin hash"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => {
          navigator.clipboard?.writeText(value);
          toast.success("Hash disalin");
        }}
      >
        <Copy className="h-3 w-3" />
      </button>
      {explorerUrl && (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Buka di Solana Explorer"
          title="Buka di Solana Explorer (Devnet)"
          className="text-muted-foreground hover:text-primary"
        >
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </span>
  );
}

/** Reactive hook returning connected Phantom public key (or null). */
export function usePhantomAddress() {
  const [address, setAddress] = useState<string | null>(
    () => getPhantomProvider()?.publicKey?.toString() ?? null,
  );
  useEffect(() => {
    const p = getPhantomProvider();
    if (!p) return;
    const sync = () => setAddress(p.publicKey?.toString() ?? null);
    const onChange = (pk: unknown) => setAddress(pk ? String(pk) : null);
    sync();
    p.on("connect", sync);
    p.on("disconnect", sync);
    p.on("accountChanged", onChange);
    return () => {
      p.removeListener?.("connect", sync);
      p.removeListener?.("disconnect", sync);
      p.removeListener?.("accountChanged", onChange);
    };
  }, []);
  return address;
}

export function ChainModeSwitch({
  useSolana,
  onChange,
}: {
  useSolana: boolean;
  onChange: (v: boolean) => void;
}) {
  const wallet = usePhantomAddress();
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/40 p-3 text-xs">
      <div className="space-y-1">
        <div className="flex items-center gap-1.5 font-medium">
          <Wallet className="h-3.5 w-3.5 text-primary" />
          <span>Catat ke Solana Devnet (Phantom)</span>
        </div>
        <p className="text-muted-foreground">
          {useSolana
            ? wallet
              ? `Terhubung (${wallet.slice(0, 4)}…${wallet.slice(-4)}). Phantom akan meminta tanda tangan dan hash bisa dicari di Solana Explorer.`
              : "Phantom belum terhubung. Saat konfirmasi, aplikasi akan meminta koneksi & tanda tangan Phantom Devnet."
            : "Mode simulasi lokal: transaksi hanya dicatat di browser (tidak masuk ke Solana Explorer)."}
        </p>
      </div>
      <Switch
        checked={useSolana}
        onCheckedChange={onChange}
        aria-label="Catat ke Solana Devnet"
      />
    </div>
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
