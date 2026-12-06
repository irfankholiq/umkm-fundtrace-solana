import { Link, useNavigate, useRouterState, type LinkProps } from "@tanstack/react-router";
import {
  Bell,
  Bot,
  Building2,
  ClipboardCheck,
  FileBarChart,
  FolderKanban,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Route as RouteIcon,
  Send,
  Settings,
  ShieldCheck,
  User,
  Wallet,
  Receipt,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { api, useAccount, useDb } from "@/lib/data/store";
import type { Role } from "@/lib/data/types";
import { Logo } from "./logo";
import { WalletButton } from "./wallet-button";

type Item = { to: NonNullable<LinkProps["to"]>; label: string; icon: typeof LayoutDashboard };
export const NAV: Record<Role, Item[]> = {
  admin: [
    { to: "/app/admin", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/admin/programs", label: "Program Pendanaan", icon: FolderKanban },
    { to: "/app/admin/umkm", label: "Data UMKM", icon: Building2 },
    { to: "/app/admin/distribution", label: "Distribusi Dana", icon: Send },
    { to: "/app/admin/transactions", label: "Riwayat Transaksi", icon: History },
    { to: "/app/admin/ai", label: "AI Assistant", icon: Bot },
    { to: "/app/admin/settings", label: "Pengaturan", icon: Settings },
  ],
  umkm: [
    { to: "/app/umkm", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/umkm/funds", label: "Dana Saya", icon: Wallet },
    { to: "/app/umkm/usage", label: "Penggunaan Dana", icon: Receipt },
    { to: "/app/umkm/history", label: "Riwayat Transaksi", icon: History },
    { to: "/app/umkm/ai", label: "AI Assistant", icon: Bot },
    { to: "/app/umkm/profile", label: "Profil Demo", icon: User },
  ],
  auditor: [
    { to: "/app/auditor", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/auditor/trail", label: "Audit Trail", icon: RouteIcon },
    { to: "/app/auditor/programs", label: "Daftar Program", icon: FolderKanban },
    { to: "/app/auditor/verify", label: "Verifikasi Dokumen", icon: ClipboardCheck },
    { to: "/app/auditor/reports", label: "Laporan Audit", icon: FileBarChart },
    { to: "/app/auditor/ai", label: "AI Assistant", icon: Bot },
  ],
};
const roleLabel: Record<Role, string> = {
  admin: "Admin / Penyalur",
  umkm: "UMKM",
  auditor: "Auditor",
};

function Nav({ role, onNav }: { role: Role; onNav?: (() => void) | undefined }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-1">
      {NAV[role].map((it) => {
        const t = String(it.to);
        const active = path === t || (t.split("/").length > 3 && path.startsWith(t));
        return (
          <Link
            key={it.to}
            to={it.to}
            onClick={onNav}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${active ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/60"}`}
          >
            <it.icon className={`h-4 w-4 ${active ? "text-sidebar-primary" : ""}`} />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({ role, onNav }: { role: Role; onNav?: (() => void) | undefined }) {
  return (
    <div className="flex h-full flex-col gap-6 bg-sidebar p-4 text-sidebar-foreground">
      <Logo inverted />
      <div className="rounded-md border border-sidebar-border px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 text-sidebar-primary">
          <ShieldCheck className="h-3.5 w-3.5" /> {roleLabel[role]}
        </div>
      </div>
      <Nav role={role} onNav={onNav} />
      <p className="mt-auto text-[11px] leading-relaxed opacity-60">
        Prototype akademik. Data demo &amp; simulasi blockchain.
      </p>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const acc = useAccount();
  const db = useDb();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (!acc) return null;
  const title = NAV[acc.role].find((i) => i.to === path)?.label ?? "";
  const pending = db.reports.filter(
    (r) => r.status === "Menunggu" && (acc.role !== "umkm" || r.umkmId === acc.umkmId),
  ).length;
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        <SidebarBody role={acc.role} />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 border-0 p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarBody role={acc.role} onNav={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <span className="truncate text-sm font-semibold">{title}</span>
          <div className="ml-auto flex items-center gap-2">
            <span className="relative p-2" title={`${pending} laporan menunggu verifikasi`}>
              <Bell className="h-4 w-4 text-muted-foreground" />
              {pending > 0 && (
                <span className="absolute right-0.5 top-0.5 rounded-full bg-warning px-1 text-[10px] font-bold text-primary-foreground">
                  {pending}
                </span>
              )}
            </span>
            <WalletButton />
            <div className="hidden text-right md:block">
              <div className="text-sm font-medium leading-tight">{acc.name}</div>
              <div className="text-xs text-muted-foreground">{acc.email}</div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                api.logout();
                nav({ to: "/login", replace: true });
              }}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
