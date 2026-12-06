import { createFileRoute, redirect } from "@tanstack/react-router";
import { currentAccount, load } from "@/lib/data/store";

export const Route = createFileRoute("/app/")({
  beforeLoad: () => {
    const r = currentAccount(load())?.role;
    throw redirect({
      to:
        r === "admin"
          ? "/app/admin"
          : r === "auditor"
            ? "/app/auditor"
            : r === "umkm"
              ? "/app/umkm"
              : "/login",
    });
  },
});
