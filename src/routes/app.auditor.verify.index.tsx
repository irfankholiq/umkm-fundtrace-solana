import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Empty, PageHeader, StatusBadge } from "@/components/app/ui-bits";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { rupiah } from "@/lib/data/calc";
import { useDb } from "@/lib/data/store";
import type { ReportStatus } from "@/lib/data/types";

export const Route = createFileRoute("/app/auditor/verify/")({ component: VerifyList });

function VerifyList() {
  const db = useDb();
  const [tab, setTab] = useState<ReportStatus | "all">("Menunggu");
  const list = db.reports
    .filter((r) => tab === "all" || r.status === tab)
    .slice()
    .reverse();
  return (
    <div className="space-y-4">
      <PageHeader
        title="Verifikasi Dokumen"
        desc="Periksa laporan penggunaan dana dan kecocokan hash bukti."
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as ReportStatus | "all")}>
        <TabsList>
          <TabsTrigger value="Menunggu">Menunggu</TabsTrigger>
          <TabsTrigger value="Terverifikasi">Terverifikasi</TabsTrigger>
          <TabsTrigger value="Ditolak">Ditolak</TabsTrigger>
          <TabsTrigger value="all">Semua</TabsTrigger>
        </TabsList>
      </Tabs>
      <Card>
        <CardContent className="p-0">
          {list.length === 0 ? (
            <Empty text="Tidak ada laporan pada status ini." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>UMKM</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.id}</TableCell>
                    <TableCell className="text-sm">
                      {db.umkms.find((u) => u.id === r.umkmId)?.name}
                    </TableCell>
                    <TableCell className="text-sm">{r.category}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {rupiah(r.amount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        asChild
                        size="sm"
                        variant={r.status === "Menunggu" ? "default" : "outline"}
                      >
                        <Link to="/app/auditor/verify/$id" params={{ id: r.id }}>
                          {r.status === "Menunggu" ? "Periksa" : "Lihat"}
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
