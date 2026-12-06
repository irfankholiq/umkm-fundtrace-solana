import { redirect } from "@tanstack/react-router";
import { currentAccount, load } from "@/lib/data/store";
import type { Role } from "@/lib/data/types";

/** Route-level RBAC (UI layer). Actions re-check the role in the data layer too. */
export function requireRole(role: Role) {
  const acc = currentAccount(load());
  if (!acc) throw redirect({ to: "/login" });
  if (acc.role !== role)
    throw redirect({
      to:
        acc.role === "admin" ? "/app/admin" : acc.role === "auditor" ? "/app/auditor" : "/app/umkm",
    });
}
