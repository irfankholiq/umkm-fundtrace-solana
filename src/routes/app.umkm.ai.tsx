import { createFileRoute } from "@tanstack/react-router";
import { AiAssistant } from "@/components/app/ai-assistant";
import { PageHeader } from "@/components/app/ui-bits";

export const Route = createFileRoute("/app/umkm/ai")({
  component: UmkmAiPage,
});

function UmkmAiPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        desc="Tanyakan seputar dana bantuan, prosedur pelaporan, atau informasi program kepada AI."
      />
      <AiAssistant />
    </div>
  );
}
