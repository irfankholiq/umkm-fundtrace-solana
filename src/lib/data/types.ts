// Domain model. Off-chain records live in the (mock) database; LedgerTx is the
// on-chain-shaped metadata only — never names, contacts or files.
export type Role = "admin" | "umkm" | "auditor";

export type ProgramStatus = "Aktif" | "Draft" | "Selesai";
export interface Program {
  id: string;
  name: string;
  description: string;
  budget: number;
  status: ProgramStatus;
  createdAt: string;
}

export interface Umkm {
  id: string;
  pseudoId: string; // the only identifier written to the ledger
  name: string;
  sector: string;
  programId: string;
  status: "Aktif" | "Nonaktif";
}

export type ReportStatus = "Menunggu" | "Terverifikasi" | "Ditolak";
export interface UsageReport {
  id: string;
  umkmId: string;
  programId: string;
  allocationTxId: string;
  category: string;
  amount: number;
  date: string;
  note: string;
  docName: string;
  docContent: string; // dummy invoice body (off-chain)
  docHash: string;
  status: ReportStatus;
  rejectReason?: string;
  txId: string;
  createdAt: string;
}

export type TxType = "ALOKASI" | "PENGGUNAAN" | "VERIFIKASI" | "PENOLAKAN" | "KOREKSI";
export type TxSource = "SIMULASI" | "SOLANA_DEVNET";
export interface LedgerTx {
  id: string;
  type: TxType;
  programId: string;
  recipientPseudoId: string;
  amount: number;
  timestamp: string;
  docHash?: string;
  refTxId?: string;
  prevHash: string;
  txHash: string;
  blockNumber: number;
  source: TxSource;
  status: "Terkonfirmasi (Simulasi)" | "Terkonfirmasi (Solana Devnet)";
  signer?: string;
  explorerUrl?: string;
}

export interface AllocationMeta {
  txId: string;
  umkmId: string;
  note: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actorRole: Role;
  actorName: string;
  action: string;
  entityId: string;
  detail: string;
}

export interface Account {
  id: string;
  email: string;
  name: string;
  role: Role;
  umkmId?: string;
}

export interface DbState {
  programs: Program[];
  umkms: Umkm[];
  ledger: LedgerTx[];
  allocations: AllocationMeta[];
  reports: UsageReport[];
  audit: AuditLog[];
  session: { accountId: string } | null;
}
