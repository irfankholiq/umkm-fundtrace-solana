import { createFileRoute } from "@tanstack/react-router";
import { Bot, Database } from "lucide-react";
import { AiAssistant } from "@/components/app/ai-assistant";
import { PageHeader } from "@/components/app/ui-bits";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KnowledgeBaseManager } from "@/components/app/knowledge-base-manager";

export const Route = createFileRoute("/app/admin/ai")({
  component: AdminAiPage,
});

function AdminAiPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        desc="Asisten cerdas berbasis RAG untuk program pendanaan UMKM. Admin dapat mengelola knowledge base dan berkonsultasi dengan AI."
      />
      <Tabs defaultValue="chat">
        <TabsList>
          <TabsTrigger value="chat" className="gap-2">
            <Bot className="h-3.5 w-3.5" />
            Chat AI
          </TabsTrigger>
          <TabsTrigger value="kb" className="gap-2">
            <Database className="h-3.5 w-3.5" />
            Knowledge Base
          </TabsTrigger>
        </TabsList>
        <TabsContent value="chat" className="mt-4">
          <AiAssistant />
        </TabsContent>
        <TabsContent value="kb" className="mt-4">
          <KnowledgeBaseManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
