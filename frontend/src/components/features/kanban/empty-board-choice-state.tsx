"use client";

import { Sparkle, Plus, ArrowRight } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";

interface EmptyBoardChoiceStateProps {
  onApplyStarterTemplate: () => void;
  onSelectCreateBlank: () => void;
  isSubmittingTemplate: boolean;
}

export function EmptyBoardChoiceState({
  onApplyStarterTemplate,
  onSelectCreateBlank,
  isSubmittingTemplate,
}: EmptyBoardChoiceStateProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12 max-w-2xl mx-auto my-auto text-center gap-9 animate-in fade-in duration-300 select-none">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-mono tracking-[0.2em] uppercase text-muted-foreground">
          Empty Board
        </span>
        <h3 className="text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
          Set up your board
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
        <Card
          role="button"
          tabIndex={0}
          onClick={() => !isSubmittingTemplate && onApplyStarterTemplate()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isSubmittingTemplate) {
              e.preventDefault();
              onApplyStarterTemplate();
            }
          }}
          className="w-full p-5 sm:p-6 bg-surface-l1 hover:bg-surface-l2 border-border hover:border-border-strong text-left transition-colors group cursor-pointer shadow-none outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkle className="size-4 text-primary shrink-0" />
              <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                Standard Board
              </span>
            </div>
            <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all opacity-0 group-hover:opacity-100" />
          </div>

          <div className="flex items-center gap-3 mt-3 text-xs font-medium">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full shrink-0 bg-[#5e6ad2]" />
              <span>To Do</span>
            </span>
            <span className="text-muted-foreground/60">•</span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full shrink-0 bg-[#F59E0B]" />
              <span>In Progress</span>
            </span>
            <span className="text-muted-foreground/60">•</span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full shrink-0 bg-[#27a644]" />
              <span>Done</span>
            </span>
          </div>
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={onSelectCreateBlank}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectCreateBlank();
            }
          }}
          className="w-full p-5 sm:p-6 bg-surface-l1 hover:bg-surface-l2 border-border hover:border-border-strong text-left transition-colors group cursor-pointer justify-between shadow-none outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Plus className="size-4 text-muted-foreground group-hover:text-foreground shrink-0 transition-colors" />
              <span className="text-sm font-semibold text-foreground">
                Custom Column
              </span>
            </div>
            <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all opacity-0 group-hover:opacity-100" />
          </div>
          <p className="text-xs text-muted-foreground mt-3 font-mono">
            Type your own custom column name
          </p>
        </Card>
      </div>
    </div>
  );
}
