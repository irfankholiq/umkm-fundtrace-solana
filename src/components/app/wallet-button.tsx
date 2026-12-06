// Phantom wallet connection only (Solana Devnet). Never requests keys, seed
// phrases or transaction signatures — only the public address.
import { useEffect, useState } from "react";
import { Copy, LogOut, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const SOLANA_CLUSTER = "devnet" as const;

type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: { toString(): string } | null;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
  on(ev: string, cb: (...a: unknown[]) => void): void;
  removeListener?(ev: string, cb: (...a: unknown[]) => void): void;
};

function getProvider(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { phantom?: { solana?: PhantomProvider }; solana?: PhantomProvider };
  const p = w.phantom?.solana ?? w.solana;
  return p?.isPhantom ? p : null;
}

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function WalletButton() {
  const [address, setAddress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = getProvider();
    if (!p) return;
    const onConnect = () => setAddress(p.publicKey?.toString() ?? null);
    const onDisconnect = () => setAddress(null);
    const onChange = (pk: unknown) => setAddress(pk ? String(pk) : null);
    p.on("connect", onConnect);
    p.on("disconnect", onDisconnect);
    p.on("accountChanged", onChange);
    // Silent reconnect only if the user already trusted this site.
    p.connect({ onlyIfTrusted: true }).then((r) => setAddress(r.publicKey.toString())).catch(() => {});
    return () => {
      p.removeListener?.("connect", onConnect);
      p.removeListener?.("disconnect", onDisconnect);
      p.removeListener?.("accountChanged", onChange);
    };
  }, []);

  async function connect() {
    const p = getProvider();
    if (!p) {
      toast.error("Phantom Wallet tidak terpasang", {
        description: "Pasang ekstensi Phantom lalu muat ulang halaman.",
        action: { label: "Unduh", onClick: () => window.open("https://phantom.app/download", "_blank", "noopener") },
      });
      return;
    }
    setBusy(true);
    try {
      const r = await p.connect();
      setAddress(r.publicKey.toString());
      toast.success("Wallet terhubung (Solana Devnet)");
    } catch {
      toast.error("Koneksi wallet gagal atau dibatalkan");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    try {
      await getProvider()?.disconnect();
    } finally {
      setAddress(null);
      toast.success("Wallet diputus");
    }
  }

  if (!address)
    return (
      <Button variant="outline" size="sm" onClick={connect} disabled={busy} aria-label="Connect Wallet">
        <Wallet className="h-4 w-4" />
        <span className="hidden sm:inline">{busy ? "Menghubungkan…" : "Connect Wallet"}</span>
      </Button>
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="font-mono" aria-label="Menu wallet">
          <Wallet className="h-4 w-4 text-primary" />
          <span className="hidden sm:inline">{short(address)}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Phantom · Solana Devnet
          <div className="font-mono text-foreground">{short(address)}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            navigator.clipboard?.writeText(address);
            toast.success("Alamat disalin");
          }}
        >
          <Copy className="h-4 w-4" /> Salin alamat
        </DropdownMenuItem>
        <DropdownMenuItem onClick={disconnect}>
          <LogOut className="h-4 w-4" /> Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
