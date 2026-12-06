import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/app/app-shell";
import { currentAccount, load } from "@/lib/data/store";

// Demo session lives in browser storage, so the dashboard renders client-only.
export const Route = createFileRoute("/app")({
  ssr: false,
  beforeLoad: () => {
    if (!currentAccount(load())) throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [{ title: "Dashboard — UMKM Fund Trace" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
