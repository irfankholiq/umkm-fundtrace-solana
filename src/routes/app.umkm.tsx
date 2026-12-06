import { createFileRoute, Outlet } from "@tanstack/react-router";
import { requireRole } from "@/lib/role-guard";

export const Route = createFileRoute("/app/umkm")({
  beforeLoad: () => requireRole("umkm"),
  component: Outlet,
});
