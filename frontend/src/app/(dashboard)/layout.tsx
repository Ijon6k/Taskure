"use client";

import { useEffect } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileHeader } from "@/components/layout/mobile-header";
import { useUIStore } from "@/store/use-ui-store";
import { AIChatBubble } from "@/components/features/ai-console/ai-chat-bubble";
import { AuthProvider } from "@/components/providers/auth-provider";
import { workspaceService } from "@/lib/api/services/workspace.service";
import { hydrateGlobalTagLibrary, type CustomTag, type TagCategory } from "@/lib/tags";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const openCreateProject = useUIStore((s) => s.openCreateProject);

  useEffect(() => {
    workspaceService
      .getDefaultWorkspace()
      .then((ws) => {
        const lib = ws?.settings?.tag_library as
          | { categories?: TagCategory[]; tags?: CustomTag[] }
          | undefined;
        if (lib) hydrateGlobalTagLibrary(lib);
      })
      .catch(() => {});
  }, []);

  return (
    <AuthProvider>
      <div className="flex flex-col md:flex-row h-screen bg-surface-l0 text-theme-primary font-sans overflow-hidden">
        <MobileHeader title="Taskure" onOpenCreateProject={openCreateProject} />
        <Sidebar onOpenCreateProject={openCreateProject} />
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          {children}
        </div>
        <AIChatBubble />
      </div>
    </AuthProvider>
  );
}
