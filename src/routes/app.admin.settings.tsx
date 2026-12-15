import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { ChainBadge, PageHeader } from "@/components/app/ui-bits";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { chainConfig } from "@/lib/data/blockchain";
import { SOLANA_RPC_URL } from "@/lib/data/solana";
import { api } from "@/lib/data/store";

export const Route = createFileRoute("/app/admin/settings")({ component: Settings });

function Settings() {
  return (
    <div className="space-y-6">
      <PageHeader title="Pengaturan" desc="Konfigurasi jaringan dan data demo." />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Jaringan blockchain</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <ChainBadge source="SOLANA_DEVNET" />
          <dl className="grid grid-cols-[160px_1fr] gap-2">
            <dt className="text-muted-foreground">Mode</dt>
            <dd className="font-mono">{chainConfig.mode}</dd>
            <dt className="text-muted-foreground">Cluster</dt>
            <dd className="font-mono">{chainConfig.cluster}</dd>
            <dt className="text-muted-foreground">RPC Endpoint</dt>
            <dd className="font-mono break-all">{SOLANA_RPC_URL}</dd>
            <dt className="text-muted-foreground">SPL Memo Program</dt>
            <dd className="font-mono break-all">{chainConfig.memoProgramId}</dd>
          </dl>
          <p className="text-muted-foreground">
            Transaksi baru dapat dicatat ke Solana Devnet menggunakan Phantom Wallet (SPL Memo
            Program) sehingga signature dapat dicari dan diverifikasi langsung di Solana Explorer.
            Tidak ada private key yang disimpan di frontend maupun backend.
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data demo</CardTitle>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">
                <RotateCcw className="h-4 w-4" /> Reset data demo
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset data demo?</AlertDialogTitle>
                <AlertDialogDescription>
                  Semua perubahan di browser ini dikembalikan ke data awal.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    api.reset();
                    toast.success("Data demo direset");
                  }}
                >
                  Reset
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
