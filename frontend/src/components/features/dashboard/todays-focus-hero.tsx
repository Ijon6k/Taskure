"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckSquare, Square } from "@phosphor-icons/react";
import { FocusItem, api } from "@/lib/api";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { DueDateText } from "@/components/ui/due-date-text";
import { useTheme } from "@/components/providers/theme-provider";
import { WorkspaceStateCode } from "@/lib/helpers/workspace-state";
import { useUIStore } from "@/store/use-ui-store";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateFocusQueries } from "@/lib/api/queries/use-workspace";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";

interface TodaysFocusHeroProps {
  hero: FocusItem | null;
  loading: boolean;
  stateCode: WorkspaceStateCode;
  onOpenCreateProject?: () => void;
}

export function TodaysFocusHero({
  hero,
  loading,
  stateCode,
  onOpenCreateProject,
}: TodaysFocusHeroProps) {
  const { getProjectNavUrl } = useTheme();
  const setSelectedTaskId = useUIStore((s) => s.setSelectedTaskId);
  const queryClient = useQueryClient();

  const [togglingSubtaskId, setTogglingSubtaskId] = useState<string | null>(null);

  if (loading) {
    return (
      <Card className="w-full bg-surface-l2 border-border p-6 sm:p-8 min-h-[180px]">
        <div className="flex flex-col gap-3">
          <Skeleton className="w-24 h-3" />
          <Skeleton className="w-2/3 h-7" />
          <Skeleton className="w-1/3 h-4" />
          <Skeleton className="w-32 h-8 mt-2" />
        </div>
      </Card>
    );
  }

  if (!hero || !hero.task || !hero.project?.id) {
    return (
      <FallbackCard
        stateCode={stateCode}
        onOpenCreateProject={onOpenCreateProject}
      />
    );
  }

  const { task, project } = hero;
  const projectName = project?.name || "Project";
  const projectColor = project?.color || "#5e6ad2";
  const checklist =
    ("checklist" in task && task.checklist
      ? task.checklist
      : "checklist_items" in task
        ? task.checklist_items
        : []) || [];
  const checklistSummary = "checklist_summary" in task ? task.checklist_summary : undefined;

  const handleToggleSubtask = async (subtaskId: string, currentCompleted: boolean, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (togglingSubtaskId) return;

    setTogglingSubtaskId(subtaskId);
    try {
      await api.updateChecklistItem(subtaskId, { is_completed: !currentCompleted });
      invalidateFocusQueries(queryClient);
      toast.success(currentCompleted ? "Subtask unchecked" : "Subtask completed!");
    } catch (err) {
      toast.error("Failed to update subtask: " + (err as Error).message);
    } finally {
      setTogglingSubtaskId(null);
    }
  };

  return (
    <Card className="w-full bg-surface-l2 border-border p-6 sm:p-8 relative overflow-hidden group/hero shadow-none">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 60% 80% at 88% 45%, var(--brand-accent) 0%, transparent 70%)",
          opacity: 0.06,
        }}
      />

      <CardContent className="p-0 flex flex-col gap-5 relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span
              className="size-2 rounded-full shrink-0"
              style={{ backgroundColor: projectColor }}
            />
            <span>{projectName}</span>
            {hero.reason_tag && (
              <>
                <span className="font-normal">·</span>
                <span className="font-normal">{hero.reason_tag}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <PriorityBadge priority={task.priority} />
            <DueDateText dateStr={task.due_date} />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSelectedTaskId(task.id)}
          className="text-left w-full group/title cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/40 rounded"
        >
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground group-hover/title:text-primary transition-colors tracking-tight leading-snug max-w-[760px]">
            {task.title}
          </h2>
        </button>

        {checklist && checklist.length > 0 && (
          <div className="flex flex-col gap-1.5 max-w-[480px]">
            <div className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
              {checklist.filter((c) => c.is_completed).length}/{checklist.length} subtasks done
            </div>
            {checklist.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleToggleSubtask(item.id, item.is_completed, e)}
                disabled={togglingSubtaskId === item.id}
                className="flex items-center gap-2 text-xs hover:bg-surface-l3/60 px-2 py-1 -mx-2 rounded-md transition-colors w-full text-left cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
              >
                {togglingSubtaskId === item.id ? (
                  <Spinner className="size-3.5 text-primary shrink-0" />
                ) : item.is_completed ? (
                  <CheckSquare weight="fill" className="size-3.5 text-primary shrink-0" />
                ) : (
                  <Square className="size-3.5 text-muted-foreground shrink-0" />
                )}
                <span
                  className={
                    item.is_completed
                      ? "line-through text-muted-foreground"
                      : "text-foreground"
                  }
                >
                  {item.title}
                </span>
              </button>
            ))}
          </div>
        )}

        {(!checklist || checklist.length === 0) && checklistSummary && checklistSummary.total > 0 && (
          <div className="text-[12px] text-muted-foreground">
            {checklistSummary.completed}/{checklistSummary.total} subtasks completed
          </div>
        )}

        <div className="pt-1 flex items-center gap-3">
          <Button asChild size="sm">
            <Link href={getProjectNavUrl(task.project_id)}>
              <span>Continue in {projectName}</span>
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function FallbackCard({
  stateCode,
  onOpenCreateProject,
}: {
  stateCode: WorkspaceStateCode;
  onOpenCreateProject?: (() => void) | undefined;
}) {
  let title: string;
  let subtitle: string;
  let cta: React.ReactNode = null;

  switch (stateCode) {
    case "FRESH":
      title = "Start something";
      subtitle = "Create a project to begin.";
      if (onOpenCreateProject) {
        cta = (
          <Button type="button" size="sm" onClick={onOpenCreateProject}>
            New project
          </Button>
        );
      }
      break;

    case "ARCHIVED":
      title = "All projects archived";
      subtitle = "Restore or create an active project to surface priorities.";
      cta = (
        <Button asChild variant="secondary" size="sm">
          <Link href="/projects">View projects</Link>
        </Button>
      );
      break;

    case "EMPTY":
      title = "Ready when you are";
      subtitle = "Add your first task to any project.";
      cta = (
        <Button asChild size="sm">
          <Link href="/projects">Go to projects</Link>
        </Button>
      );
      break;

    case "PAUSED":
      title = "Focus is paused";
      subtitle = "No projects are included in today's focus.";
      cta = (
        <Button asChild variant="secondary" size="sm">
          <Link href="/projects">Go to projects</Link>
        </Button>
      );
      break;

    case "CLEAR":
    default:
      title = "All clear";
      subtitle = "Nothing needs your attention right now.";
      break;
  }

  return (
    <Card className="w-full bg-surface-l2 border-border p-8 min-h-[160px] justify-center shadow-none">
      <CardContent className="p-0 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 max-w-[480px]">
          <h2 className="text-xl font-semibold text-foreground tracking-tight">{title}</h2>
          <p className="text-[13px] text-muted-foreground leading-relaxed">{subtitle}</p>
        </div>
        {cta && <div>{cta}</div>}
      </CardContent>
    </Card>
  );
}
