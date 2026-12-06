import { createFileRoute, Outlet } from "@tanstack/react-router";
import { requireRole } from "@/lib/role-guard";

export const Route = createFileRoute("/app/auditor")({
  beforeLoad: () => requireRole("auditor"),
  component: Outlet,
});
