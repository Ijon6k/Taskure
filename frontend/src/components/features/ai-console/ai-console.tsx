"use client";

import { useCallback, useEffect, useRef, memo } from "react";
import { List, ChartBar, ArrowsOut, ArrowsIn } from "@phosphor-icons/react";
import { useAIConsoleStore, createUserMessage, createAssistantPlaceholder, type AIActivity, type ContextUsage } from "./store";
import { ModeSelector } from "./mode-selector";
import { MessageStream } from "./message-stream";
import { InputArea } from "./input-area";
import { ContextPanel } from "./context-panel";
import { ConversationList, type ConversationItem } from "./conversation-list";
import { conversationsService } from "@/lib/api/services/conversations.service";
import type { Conversation } from "@/lib/api/types";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

function toConversationItem(c: Conversation): ConversationItem {
  return {
    id: c.id,
    title: c.title,
    mode: c.mode,
    updatedAt: c.updated_at,
  };
}

export const AIConsole = memo(function AIConsole() {
  const error = useAIConsoleStore((s) => s.error);
  const isContextPanelOpen = useAIConsoleStore((s) => s.isContextPanelOpen);
  const setContextPanelOpen = useAIConsoleStore((s) => s.setContextPanelOpen);
  const contextUsage = useAIConsoleStore((s) => s.contextUsage);
  const projectId = useAIConsoleStore((s) => s.projectId);
  const mode = useAIConsoleStore((s) => s.mode);
  const addMessage = useAIConsoleStore((s) => s.addMessage);
  const clearMessages = useAIConsoleStore((s) => s.clearMessages);
  const setError = useAIConsoleStore((s) => s.setError);
  const setContextUsage = useAIConsoleStore((s) => s.setContextUsage);

  const conversations = useAIConsoleStore((s) => s.conversations);
  const setConversations = useAIConsoleStore((s) => s.setConversations);
  const prependConversation = useAIConsoleStore((s) => s.prependConversation);
  const removeConversation = useAIConsoleStore((s) => s.removeConversation);
  const activeConvId = useAIConsoleStore((s) => s.activeConversationId);
  const setActiveConvId = useAIConsoleStore((s) => s.setActiveConversationId);

  const prevProjectIdRef = useRef<string>("");

  const handleSelectConversation = useCallback((id: string) => {
    setActiveConvId(id);
    if (projectId && typeof window !== "undefined") {
      try {
        localStorage.setItem(`taskure_ai_active_conv_${projectId}`, id);
      } catch {
        // ignore storage quota errors
      }
    }

    conversationsService
      .getMessages(id)
      .then((msgs) => {
        clearMessages();
        let lastUsage: ContextUsage | null = null;
        for (const m of msgs) {
          if (m.role === "user") {
            addMessage(createUserMessage(m.content));
          } else if (m.role === "assistant") {
            const placeholder = createAssistantPlaceholder();
            const meta = m.metadata as { activities?: AIActivity[]; contextUsage?: ContextUsage } | undefined;
            const activities = Array.isArray(meta?.activities) ? meta.activities : undefined;
            const usage = meta?.contextUsage;
            if (usage) {
              lastUsage = usage;
            }
            addMessage({
              ...placeholder,
              content: m.content,
              executionState: "done",
              ...(activities ? { activities } : {}),
              ...(usage ? { contextUsage: usage } : {}),
            });
          }
        }
        setContextUsage(lastUsage);
      })
      .catch((e) => {
        toast.error("Failed to load messages");
        console.warn("Failed to load messages", e);
      });
  }, [projectId, addMessage, clearMessages, setActiveConvId, setContextUsage]);

  // Fetch conversations for the current project. Reset state ONLY when switching projects.
  useEffect(() => {
    if (!projectId) return;

    if (prevProjectIdRef.current !== projectId) {
      prevProjectIdRef.current = projectId;
      setConversations([]);
      setActiveConvId(null);
      clearMessages();
      setError(null);
      setContextUsage(null);
    }

    conversationsService
      .list(projectId)
      .then((data) => {
        setConversations(data.map(toConversationItem));
        if (typeof window !== "undefined") {
          const savedId = localStorage.getItem(`taskure_ai_active_conv_${projectId}`);
          if (savedId && data.some((c) => c.id === savedId)) {
            handleSelectConversation(savedId);
          }
        }
      })
      .catch((e) => {
        console.warn("Failed to load conversations", e);
      });
  }, [projectId, setConversations, setActiveConvId, clearMessages, setError, setContextUsage, handleSelectConversation]);

	  const handleNewConversation = useCallback(async () => {
    try {
      const resp = await conversationsService.create(projectId, {
        title: "New Conversation",
        mode,
      });
      const newConv = resp.data as Conversation;
      const convItem: ConversationItem = {
        id: newConv.id,
        title: newConv.title,
        mode: newConv.mode,
        updatedAt: newConv.updated_at,
      };
      prependConversation(convItem);
      setActiveConvId(convItem.id);
      clearMessages();
    } catch (e) {
      toast.error("Failed to create conversation");
      console.warn("Failed to create conversation", e);
    }
  }, [projectId, mode, clearMessages, prependConversation, setActiveConvId]);

  const handleDeleteConversation = useCallback(
    async (id: string) => {
      try {
        await conversationsService.delete(id);
        removeConversation(id);
        if (activeConvId === id) {
          setActiveConvId(null);
          clearMessages();
          if (projectId && typeof window !== "undefined") {
            localStorage.removeItem(`taskure_ai_active_conv_${projectId}`);
          }
        }
        toast.success("Conversation deleted");
      } catch (e) {
        toast.error("Failed to delete conversation");
        console.warn("Failed to delete conversation", e);
      }
    },
    [activeConvId, clearMessages, removeConversation, setActiveConvId]
  );

  const isHistorySidebarOpen = useAIConsoleStore((s) => s.isHistorySidebarOpen);
  const setIsHistorySidebarOpen = useAIConsoleStore((s) => s.setIsHistorySidebarOpen);
  const toggleHistorySidebar = useAIConsoleStore((s) => s.toggleHistorySidebar);
  const isFullView = useAIConsoleStore((s) => s.isFullView);
  const toggleFullView = useAIConsoleStore((s) => s.toggleFullView);

  useEffect(() => {
    if (isFullView && typeof window !== "undefined" && window.innerWidth >= 768) {
      setIsHistorySidebarOpen(true);
    }
  }, [isFullView, setIsHistorySidebarOpen]);

  return (
    <div className="flex h-full bg-surface-l0 relative overflow-hidden">
      {/* Conversation sidebar (closed by default, opened via burger menu) */}
      {isHistorySidebarOpen && (
        <div className="absolute inset-y-0 left-0 z-20 w-64 shadow-xl md:relative md:shadow-none bg-surface-l1 transition-all duration-200">
          <ConversationList
            conversations={conversations}
            activeId={activeConvId}
            onSelect={(id) => {
              handleSelectConversation(id);
              // Close history sidebar after selection on smaller screens
              if (window.innerWidth < 768) toggleHistorySidebar();
            }}
            onNew={handleNewConversation}
            onDelete={handleDeleteConversation}
          />
        </div>
      )}

      {/* Main chat area */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Top bar: Burger sidebar toggle + Mode selector + Full view toggle */}
        <div className="shrink-0 flex items-center justify-between px-3.5 pt-3 pb-2 bg-surface-l1/30 gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={isHistorySidebarOpen ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={toggleHistorySidebar}
              className={
                isHistorySidebarOpen
                  ? "bg-brand-accent-subtle text-brand-accent"
                  : "bg-surface-l2 text-theme-secondary hover:text-theme-primary"
              }
              title={isHistorySidebarOpen ? "Close chat history" : "Open chat history"}
              aria-label="Toggle chat history"
            >
              <List className="w-4 h-4" />
            </Button>

            <ModeSelector />
          </div>

          <div className="flex items-center gap-2">
            {error && (
              <span className="text-[11px] text-semantic-danger font-mono truncate max-w-40" title={error}>
                {error}
              </span>
            )}

            {contextUsage && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setContextPanelOpen(!isContextPanelOpen)}
                className={
                  isContextPanelOpen
                    ? "bg-brand-accent-subtle text-brand-accent"
                    : "text-theme-tertiary hover:text-theme-secondary"
                }
                title="Toggle context usage panel"
              >
                <ChartBar className="w-3.5 h-3.5" />
                <span>Usage</span>
              </Button>
            )}

            {/* Full View Toggle */}
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              onClick={toggleFullView}
              title={isFullView ? "Exit Full View" : "Full View (1 Viewport)"}
              aria-label="Toggle full view"
            >
              {isFullView ? (
                <ArrowsIn className="w-4 h-4" />
              ) : (
                <ArrowsOut className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Messages */}
        <MessageStream />

        {/* Context panel */}
        <div className="shrink-0">
          <ContextPanel />
        </div>

        {/* Input */}
        <InputArea />
      </div>
    </div>
  );
});

export { AIConsole as default };
