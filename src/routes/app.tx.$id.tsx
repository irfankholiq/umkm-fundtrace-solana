import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Database, ExternalLink, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { reportOfTx, umkmOfTx } from "@/components/app/tx-explorer";
import {
  ChainBadge,
  ChainModeSwitch,
  Hash,
  PageHeader,
  StatusBadge,
  TxTypeBadge,
} from "@/components/app/ui-bits";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mockChain } from "@/lib/data/blockchain";
import { fmtDate, rupiah } from "@/lib/data/calc";
import {
  getPhantomProvider,
  verifySolanaDevnetTx,
  type SolanaVerificationResult,
} from "@/lib/data/solana";
import { api, useAccount, useDb } from "@/lib/data/store";

export const Route = createFileRoute("/app/tx/$id")({ component: TxDetail });

function TxDetail() {
  const { id } = Route.useParams();
  const db = useDb();
  const acc = useAccount()!;
  const [verifyingSolana, setVerifyingSolana] = useState(false);
  const [solanaCheck, setSolanaCheck] = useState<SolanaVerificationResult | null>(null);

  const tx = db.ledger.find((t) => t.id === id);
  const u = tx ? umkmOfTx(db, tx) : undefined;
  const back =
    acc.role === "admin"
      ? "/app/admin/transactions"
      : acc.role === "auditor"
        ? "/app/auditor/trail"
        : "/app/umkm/history";
  if (!tx || (acc.role === "umkm" && u?.id !== acc.umkmId))
    return (
      <p className="text-sm text-muted-foreground">
        Transaksi tidak ditemukan atau Anda tidak memiliki akses.{" "}
        <Link to={back} className="text-primary">
          Kembali
        </Link>
      </p>
    );
  const rep = reportOfTx(db, tx);
  const related = db.ledger.filter((t) => t.refTxId === tx.id || t.id === tx.refTxId);
  const isSolana = tx.source === "SOLANA_DEVNET";
  const valid = mockChain.verifyTx(tx);

  async function checkOnSolana() {
    if (!tx) return;
    setVerifyingSolana(true);
    try {
      const res = await verifySolanaDevnetTx(tx.txHash, tx);
      setSolanaCheck(res);
      if (res.verified) {
        toast.success("Transaksi ditemukan dan terkonfirmasi di Solana Devnet!");
      } else {
        toast.error(res.error ?? "Transaksi belum terverifikasi di Solana Devnet.");
      }
    } finally {
      setVerifyingSolana(false);
    }
  }

  const rows: [string, React.ReactNode][] = [
    ["Transaction ID", <span className="font-mono">{tx.id}</span>],
    ["Program ID", <span className="font-mono">{tx.programId}</span>],
    ["ID penerima pseudonim", <span className="font-mono">{tx.recipientPseudoId}</span>],
    ["Jenis transaksi", <TxTypeBadge type={tx.type} />],
    ["Nominal", tx.amount ? rupiah(tx.amount) : "-"],
    ["Timestamp", fmtDate(tx.timestamp)],
    ["Status transaksi", tx.status],
    [
      isSolana ? "Slot (Solana Devnet)" : "Block (simulasi)",
      <span className="font-mono">#{tx.blockNumber}</span>,
    ],
    ...(tx.signer
      ? ([["Wallet penandatangan", <Hash value={tx.signer} />]] as [string, React.ReactNode][])
      : []),
    ["Document hash", <Hash value={tx.docHash} />],
    [
      isSolana ? "Signature Solana Devnet" : "Transaction hash",
      <Hash value={tx.txHash} explorerUrl={tx.explorerUrl} />,
    ],
    ["Hash sebelumnya", <Hash value={tx.prevHash} />],
    ["Status verifikasi", rep ? <StatusBadge status={rep.status} /> : "-"],
    [
      "Referensi",
      tx.refTxId ? (
        <Link to="/app/tx/$id" params={{ id: tx.refTxId }} className="font-mono text-primary">
          {tx.refTxId}
        </Link>
      ) : (
        "-"
      ),
    ],
  ];
  return (
    <div className="space-y-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to={back}>Transaksi</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{tx.id}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <PageHeader
        title={`Detail Transaksi ${tx.id}`}
        desc={acc.role !== "umkm" && u ? `Off-chain: ${u.name}` : undefined}
        actions={<ChainBadge source={tx.source} explorerUrl={tx.explorerUrl} />}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Metadata on-chain</CardTitle>
            {tx.explorerUrl && (
              <Button asChild size="sm" variant="outline">
                <a href={tx.explorerUrl} target="_blank" rel="noopener noreferrer">
                  Cari di Solana Explorer <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[200px_1fr]">
              {rows.map(([k, v]) => [
                <dt key={k} className="text-muted-foreground">
                  {k}
                </dt>,
                <dd key={k + "v"}>{v}</dd>,
              ])}
            </dl>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sumber pencatatan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="flex items-center gap-2">
                <Database className="h-4 w-4" />
                {isSolana
                  ? "Metadata: Solana Devnet (SPL Memo)"
                  : "Metadata: blockchain simulasi"}
              </p>
              <p className="flex items-center gap-2">
                <Database className="h-4 w-4" /> Nama usaha &amp; dokumen: database off-chain
              </p>
              {isSolana ? (
                <div className="space-y-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={checkOnSolana}
                    disabled={verifyingSolana}
                    className="w-full"
                  >
                    {verifyingSolana ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {verifyingSolana ? "Memeriksa RPC Devnet..." : "Verifikasi di Solana Devnet"}
                  </Button>
                  {solanaCheck &&
                    (solanaCheck.verified ? (
                      <p className="flex items-start gap-2 text-xs text-success">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          Terverifikasi di Solana Devnet (Slot #{solanaCheck.slot}
                          {solanaCheck.memoMatched ? ", Memo cocok" : ""}).
                        </span>
                      </p>
                    ) : (
                      <p className="flex items-start gap-2 text-xs text-destructive">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{solanaCheck.error}</span>
                      </p>
                    ))}
                </div>
              ) : valid ? (
                <p className="flex items-center gap-2 text-success">
                  <CheckCircle2 className="h-4 w-4" /> Hash transaksi valid (simulasi)
                </p>
              ) : (
                <p className="flex items-center gap-2 text-destructive">
                  <ShieldAlert className="h-4 w-4" /> Hash tidak valid
                </p>
              )}
            </CardContent>
          </Card>
          {related.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Transaksi terkait</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {related.map((r) => (
                  <div key={r.id} className="flex items-center justify-between text-sm">
                    <Link to="/app/tx/$id" params={{ id: r.id }} className="font-mono text-primary">
                      {r.id}
                    </Link>
                    <TxTypeBadge type={r.type} />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          {acc.role === "admin" && tx.type === "ALOKASI" && <Correction refId={tx.id} />}
        </div>
      </div>
    </div>
  );
}

function Correction({ refId }: { refId: string }) {
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [useSolana, setUseSolana] = useState(() => Boolean(getPhantomProvider()));
  const [submitting, setSubmitting] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Transaksi koreksi</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Transaksi tidak dapat diedit. Buat koreksi baru (nilai negatif untuk mengurangi).
        </p>
        <div className="space-y-1.5">
          <Label>Selisih nominal (Rp)</Label>
          <Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Alasan</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <ChainModeSwitch useSolana={useSolana} onChange={setUseSolana} />
        <Button
          size="sm"
          disabled={submitting}
          onClick={async () => {
            setSubmitting(true);
            try {
              const r = await api.correctOnChain(refId, Number(delta), note, useSolana);
              if (!r.ok) return void toast.error(r.error);
              toast.success(
                r.source === "SOLANA_DEVNET"
                  ? `Koreksi ${r.id} tercatat di Solana Devnet!`
                  : `Koreksi ${r.id} tercatat`,
              );
              setDelta("");
              setNote("");
            } finally {
              setSubmitting(false);
            }
          }}
        >
          {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {submitting ? "Memproses..." : "Catat koreksi"}
        </Button>
      </CardContent>
    </Card>
  );
}
