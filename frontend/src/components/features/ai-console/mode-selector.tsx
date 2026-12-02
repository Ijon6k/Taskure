"use client";

import { memo } from "react";
import { useAIConsoleStore, type AIMode } from "./store";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface ModeOption {
  id: AIMode;
  label: string;
  description: string;
}

const MODES: ModeOption[] = [
  {
    id: "fast",
    label: "Fast",
    description: "Quick, direct answers with minimal latency — no tools",
  },
  {
    id: "thinking",
    label: "Thinking",
    description: "Step-by-step reasoning before responding — read-only tools",
  },
  {
    id: "planning",
    label: "Plan",
    description: "Structured planning + can create/edit tasks, columns, notebooks",
  },
  {
    id: "agent",
    label: "Agent",
    description: "Autonomous execution with full tool access — create kanban, write notebooks",
  },
];

export const ModeSelector = memo(function ModeSelector() {
  const mode = useAIConsoleStore((s) => s.mode);
  const setMode = useAIConsoleStore((s) => s.setMode);

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={mode}
      onValueChange={(next) => {
        if (next === "fast" || next === "thinking" || next === "planning" || next === "agent") {
          setMode(next);
        }
      }}
      className="bg-surface-l2/80 p-0.5 rounded-md border border-theme-subtle"
      aria-label="AI execution mode"
    >
      {MODES.map((opt) => (
        <ToggleGroupItem
          key={opt.id}
          value={opt.id}
          title={opt.description}
          className="h-7 px-2.5 text-[12px] font-medium border-0 whitespace-nowrap data-[state=on]:bg-surface-l3 data-[state=on]:text-theme-primary data-[state=on]:font-semibold text-theme-tertiary hover:text-theme-secondary"
        >
          {opt.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
});
