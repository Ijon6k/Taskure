"use client";

import { memo, useState } from "react";
import { useRouter } from "next/navigation";
import { Kanban, Check, CaretDown, CaretRight, ArrowSquareOut } from "@phosphor-icons/react";
import { useAIConsoleStore } from "../store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export interface PlanPhase {
  name: string;
  tasks: Array<{
    title: string;
    description?: string;
    priority?: string;
    subtasks?: string[];
  }>;
}

export function parsePlanDsl(dslStr: string): PlanPhase[] {
  const lines = dslStr.split("\n");
  const phases: PlanPhase[] = [];
  let currentPhase: PlanPhase | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("COL:")) {
      if (currentPhase && currentPhase.tasks.length > 0) {
        phases.push(currentPhase);
      }
      const rawCol = trimmed.slice(4).trim();
      const colName = rawCol.split("|")[0]?.trim() || rawCol;
      currentPhase = {
        name: colName,
        tasks: [],
      };
    } else if (trimmed.startsWith("TASK:") && currentPhase) {
      const parts = trimmed.slice(5).trim().split("|");
      const priority = parts[0]?.trim() || "medium";
      const title = parts[1]?.trim() || "";
      const description = parts[2]?.trim() || "";

      if (title) {
        currentPhase.tasks.push({
          title,
          ...(description ? { description } : {}),
          ...(priority ? { priority } : {}),
          subtasks: [],
        });
      }
    } else if (
      (trimmed.startsWith("SUB:") || trimmed.startsWith("- [ ] ") || trimmed.startsWith("- ")) &&
      currentPhase &&
      currentPhase.tasks.length > 0
    ) {
      const subTitle = trimmed
        .replace(/^SUB:\s*/i, "")
        .replace(/^- \[ \]\s*/, "")
        .replace(/^- /, "")
        .trim();
      const lastTask = currentPhase.tasks[currentPhase.tasks.length - 1];
      if (subTitle && lastTask) {
        lastTask.subtasks = [...(lastTask.subtasks || []), subTitle];
      }
    }
  }

  if (currentPhase && currentPhase.tasks.length > 0) {
    phases.push(currentPhase);
  }

  return phases;
}

function priorityColor(priority?: string): string {
  switch (priority?.toLowerCase()) {
    case "urgent":
      return "text-semantic-danger font-medium";
    case "high":
      return "text-semantic-warning font-medium";
    case "medium":
      return "text-semantic-info font-medium";
    case "low":
    default:
      return "text-theme-tertiary";
  }
}

interface PlanApprovalCardProps {
  plan_dsl?: string | undefined;
  phases?: PlanPhase[] | undefined;
}

export const PlanApprovalCard = memo(function PlanApprovalCard({
  plan_dsl,
  phases: rawPhases,
}: PlanApprovalCardProps) {
  const router = useRouter();
  const projectId = useAIConsoleStore((s) => s.projectId);
  const [showTasks, setShowTasks] = useState(false);

  const phases = plan_dsl ? parsePlanDsl(plan_dsl) : rawPhases || [];

  if (!phases || phases.length === 0) return null;

  const totalTasks = phases.reduce((acc, p) => acc + (p.tasks?.length || 0), 0);
  const totalSubtasks = phases.reduce(
    (acc, p) => acc + p.tasks.reduce((sAcc, t) => sAcc + (t.subtasks?.length || 0), 0),
    0
  );

  const handleOpenBoard = () => {
    if (projectId) {
      router.push(`/projects/${projectId}/board`);
    }
  };

  return (
    <Card className="my-3 rounded-xl border-theme-subtle bg-surface-l1 p-4 shadow-xs flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-surface-l2 border border-theme-subtle text-brand-accent flex items-center justify-center shrink-0">
            <Kanban className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-[13.5px] font-semibold text-theme-primary leading-tight">
              Generated Kanban Plan
            </h4>
            <p className="text-[11.5px] text-theme-tertiary">
              <span className="text-theme-secondary font-medium">{phases.length} phases</span> ·{" "}
              <span className="text-theme-secondary font-medium">{totalTasks} tasks</span>
              {totalSubtasks > 0 && (
                <>
                  {" "}
                  · <span className="text-theme-secondary font-medium">{totalSubtasks} subtasks</span>
                </>
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-semantic-success">
          <Check className="w-3 h-3" />
          <span>Applied to Board</span>
        </span>
      </div>

      <div className="space-y-1 py-1">
        {phases.map((p, idx) => (
          <div key={idx} className="flex items-center justify-between text-[12.5px] py-0.5">
            <div className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-brand-accent" />
              <span className="font-medium text-theme-primary">{p.name}</span>
            </div>
            <span className="text-theme-tertiary text-[11.5px]">{p.tasks?.length || 0} tasks</span>
          </div>
        ))}
      </div>

      <div className="border-t border-theme-subtle/50 pt-2">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setShowTasks(!showTasks)}
          className="px-1.5 text-[12px] text-theme-secondary hover:text-theme-primary"
        >
          {showTasks ? <CaretDown className="w-3.5 h-3.5" /> : <CaretRight className="w-3.5 h-3.5" />}
          <span>{showTasks ? "Hide task breakdown" : "View task breakdown"}</span>
        </Button>

        {showTasks && (
          <div className="mt-2 space-y-3 max-h-56 overflow-y-auto pr-1 text-[12px]">
            {phases.map((phase, pIdx) => (
              <div key={pIdx} className="space-y-1">
                <div className="text-[11.5px] font-semibold text-theme-secondary uppercase tracking-wider">
                  {phase.name}
                </div>
                <div className="space-y-1 pl-2 border-l border-theme-subtle">
                  {phase.tasks.map((task, tIdx) => (
                    <div key={tIdx} className="py-0.5 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-theme-primary leading-snug">{task.title}</span>
                        <span className={`shrink-0 text-[11px] capitalize ${priorityColor(task.priority)}`}>
                          {task.priority || "medium"}
                        </span>
                      </div>
                      {task.subtasks && task.subtasks.length > 0 && (
                        <ul className="pl-3 space-y-0.5 text-[11px] text-theme-tertiary list-disc">
                          {task.subtasks.map((sub, sIdx) => (
                            <li key={sIdx}>{sub}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-2 flex items-center justify-end gap-2 border-t border-theme-subtle">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleOpenBoard}
          className="text-[12px]"
        >
          <Kanban className="w-3.5 h-3.5" />
          <span>View on Board</span>
          <ArrowSquareOut className="w-3 h-3 opacity-75" />
        </Button>
      </div>
    </Card>
  );
});
