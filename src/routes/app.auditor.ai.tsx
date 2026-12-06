import { createFileRoute } from "@tanstack/react-router";
import { AiAssistant } from "@/components/app/ai-assistant";
import { PageHeader } from "@/components/app/ui-bits";

export const Route = createFileRoute("/app/auditor/ai")({
  component: AuditorAiPage,
});

function AuditorAiPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        desc="Konsultasikan prosedur audit, verifikasi laporan, atau regulasi dengan AI Assistant."
      />
      <AiAssistant />
    </div>
  );
}
