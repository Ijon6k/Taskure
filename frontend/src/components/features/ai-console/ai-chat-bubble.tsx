"use client";

import { useEffect, memo } from "react";
import { useParams } from "next/navigation";
import { Sparkle, X, Robot } from "@phosphor-icons/react";
import { useAIConsoleStore } from "./store";
import { AIConsole } from "./ai-console";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-is-mobile";

export const AIChatBubble = memo(function AIChatBubble() {
  const params = useParams<{ id?: string }>();
  const projectId = params?.id || "";
  const isMobile = useIsMobile();

  const isBubbleOpen = useAIConsoleStore((s) => s.isBubbleOpen);
  const toggleBubble = useAIConsoleStore((s) => s.toggleBubble);
  const setIsBubbleOpen = useAIConsoleStore((s) => s.setIsBubbleOpen);
  const isFullView = useAIConsoleStore((s) => s.isFullView);
  const setProjectId = useAIConsoleStore((s) => s.setProjectId);

  useEffect(() => {
    if (projectId) {
      setProjectId(projectId);
    }
  }, [projectId, setProjectId]);

  // Don't render bubble if not in a project context
  if (!projectId) return null;

  return (
    <>
      {isMobile && !isFullView ? (
        <Sheet open={isBubbleOpen} onOpenChange={setIsBubbleOpen}>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            aria-describedby={undefined}
            className="h-[85dvh] w-full rounded-t-2xl border-t border-theme-subtle bg-surface-l0 p-0 flex flex-col gap-0 overflow-hidden"
          >
            <SheetTitle className="sr-only">AI Assistant</SheetTitle>

            <div className="flex justify-center pt-2 pb-1 shrink-0 bg-surface-l1/40">
              <div className="w-10 h-1 rounded-full bg-border-strong" />
            </div>

            <div className="shrink-0 flex items-center justify-between px-4 py-2 bg-surface-l1/40 border-b border-theme-subtle text-xs font-mono text-theme-tertiary">
              <div className="flex items-center gap-1.5">
                <Robot className="w-3.5 h-3.5 text-brand-accent" />
                <span className="font-semibold text-theme-primary">AI Assistant</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setIsBubbleOpen(false)}
                title="Close AI Assistant"
                aria-label="Close AI Assistant"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 min-h-0">
              <AIConsole />
            </div>
          </SheetContent>
        </Sheet>
      ) : (
        isBubbleOpen && (
          <div
            className={
              isFullView
                ? "fixed inset-0 z-50 bg-background/95 backdrop-blur-md p-3 md:p-6 flex flex-col animate-in fade-in zoom-in-95 duration-200"
                : "fixed bottom-20 right-6 z-50 w-[480px] max-w-[calc(100vw-2rem)] h-[768px] max-h-[calc(100vh-3.5rem)] rounded-xl shadow-2xl shadow-black/80 border border-theme-subtle bg-surface-l0 overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-5 duration-200"
            }
          >
            <div className="shrink-0 flex items-center justify-between px-3.5 py-2 bg-surface-l1/40 border-b border-theme-subtle text-xs font-mono text-theme-tertiary">
              <div className="flex items-center gap-1.5">
                <Robot className="w-3.5 h-3.5 text-brand-accent" />
                <span className="font-semibold text-theme-primary">AI Assistant</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={toggleBubble}
                title="Close chat bubble"
                aria-label="Close chat bubble"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>

            <div className="flex-1 min-h-0">
              <AIConsole />
            </div>
          </div>
        )
      )}

      {/* Floating Trigger Button (Bottom-Right; hidden while mobile drawer is open) */}
      {!(isMobile && isBubbleOpen) && (
        <Button
          type="button"
          variant={isBubbleOpen ? "secondary" : "primary"}
          size="icon-lg"
          onClick={toggleBubble}
          className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full shadow-xl"
          aria-label="Toggle AI Assistant"
          title="AI Assistant Chat"
        >
          {isBubbleOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <div className="relative flex items-center justify-center">
              <Sparkle className="w-5 h-5 animate-pulse" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-semantic-success border-2 border-surface-l0" />
            </div>
          )}
        </Button>
      )}
    </>
  );
});
