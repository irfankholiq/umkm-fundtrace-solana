// Phantom wallet connection (Solana Devnet). Never requests private keys or
// seed phrases — reads public address, Devnet balance, and signs user-approved transactions.
import { useEffect, useState } from "react";
import { Coins, Copy, ExternalLink, Loader2, LogOut, Wallet } from "lucide-react";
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
import {
  getDevnetBalance,
  getPhantomProvider,
  requestDevnetAirdrop,
  SOLANA_CLUSTER,
} from "@/lib/data/solana";

export { SOLANA_CLUSTER };

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function WalletButton() {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [airdropping, setAirdropping] = useState(false);

  async function refreshBalance(addr: string | null) {
    if (!addr) {
      setBalance(null);
      return;
    }
    try {
      const sol = await getDevnetBalance(addr);
      setBalance(sol);
    } catch {
      setBalance(null);
    }
  }

  useEffect(() => {
    const p = getPhantomProvider();
    if (!p) return;
    const onConnect = () => {
      const addr = p.publicKey?.toString() ?? null;
      setAddress(addr);
      void refreshBalance(addr);
    };
    const onDisconnect = () => {
      setAddress(null);
      setBalance(null);
    };
    const onChange = (pk: unknown) => {
      const addr = pk ? String(pk) : null;
      setAddress(addr);
      void refreshBalance(addr);
    };
    p.on("connect", onConnect);
    p.on("disconnect", onDisconnect);
    p.on("accountChanged", onChange);
    // Silent reconnect only if the user already trusted this site.
    p.connect({ onlyIfTrusted: true })
      .then((r) => {
        const addr = r.publicKey.toString();
        setAddress(addr);
        void refreshBalance(addr);
      })
      .catch(() => {});
    return () => {
      p.removeListener?.("connect", onConnect);
      p.removeListener?.("disconnect", onDisconnect);
      p.removeListener?.("accountChanged", onChange);
    };
  }, []);

  async function connect() {
    const p = getPhantomProvider();
    if (!p) {
      toast.error("Phantom Wallet tidak terpasang", {
        description: "Pasang ekstensi Phantom di Chrome/Edge lalu muat ulang halaman.",
        action: {
          label: "Unduh",
          onClick: () => window.open("https://phantom.app/download", "_blank", "noopener"),
        },
      });
      return;
    }
    setBusy(true);
    try {
      const r = await p.connect();
      const addr = r.publicKey.toString();
      setAddress(addr);
      void refreshBalance(addr);
      toast.success("Wallet terhubung (Solana Devnet)");
    } catch {
      toast.error("Koneksi wallet gagal atau dibatalkan");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    try {
      await getPhantomProvider()?.disconnect();
    } finally {
      setAddress(null);
      setBalance(null);
      toast.success("Wallet diputus");
    }
  }

  async function airdrop() {
    if (!address || airdropping) return;
    setAirdropping(true);
    try {
      await requestDevnetAirdrop(address);
      await refreshBalance(address);
      toast.success("Airdrop 1 SOL Devnet berhasil!");
    } catch {
      toast.error("Airdrop RPC sedang sibuk/dibatasi", {
        description: "Gunakan faucet.solana.com untuk mengisi SOL Devnet gratis.",
        action: {
          label: "Buka Faucet",
          onClick: () => window.open("https://faucet.solana.com", "_blank", "noopener"),
        },
      });
    } finally {
      setAirdropping(false);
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
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Phantom · Solana Devnet
          <div className="font-mono text-foreground">{short(address)}</div>
          <div className="mt-0.5 text-[11px] text-foreground">
            Saldo: {balance !== null ? `${balance.toFixed(4)} SOL` : "Memuat..."}
          </div>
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
        <DropdownMenuItem onClick={airdrop} disabled={airdropping}>
          {airdropping ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Coins className="h-4 w-4" />
          )}
          {airdropping ? "Mengirim Airdrop..." : "Airdrop 1 SOL (Devnet)"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            window.open(
              `https://explorer.solana.com/address/${address}?cluster=devnet`,
              "_blank",
              "noopener",
            )
          }
        >
          <ExternalLink className="h-4 w-4" /> Explorer Wallet
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={disconnect}>
          <LogOut className="h-4 w-4" /> Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
