import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/app/ui-bits";
import { useDb } from "@/lib/data/store";
import type { Program } from "@/lib/data/types";
import { ProgramDetail, ProgramTable } from "@/components/app/program-table";

export const Route = createFileRoute("/app/auditor/programs")({
  component: function Page() {
    const db = useDb();
    const [view, setView] = useState<Program | null>(null);
    return (
      <div>
        <PageHeader title="Daftar Program" desc="Akses baca untuk audit." />
        <ProgramTable db={db} onView={setView} />
        <ProgramDetail db={db} p={view} onClose={() => setView(null)} />
      </div>
    );
  },
});
