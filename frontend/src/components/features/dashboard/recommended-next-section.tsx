"use client";

import { useState } from "react";
import Link from "next/link";
import { CaretDown, CaretUp, CheckSquare } from "@phosphor-icons/react";
import { FocusItem } from "@/lib/api";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { DueDateText } from "@/components/ui/due-date-text";
import { useTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface RecommendedNextSectionProps {
  recommendations: FocusItem[];
  loading?: boolean;
}

export function RecommendedNextSection({ recommendations, loading }: RecommendedNextSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { getProjectNavUrl } = useTheme();

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        <span className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground block pb-2 border-b border-border">
          Recommended next
        </span>
        <div className="flex flex-col gap-2 mt-1">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2.5 py-2">
              <Skeleton className="size-2 rounded-full" />
              <Skeleton className="flex-1 h-4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!recommendations || recommendations.length === 0) return null;

  const displayedItems = isExpanded ? recommendations.slice(0, 10) : recommendations.slice(0, 3);
  const canExpand = recommendations.length > 3;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <span className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
          Recommended next
        </span>
        {canExpand && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <span>{isExpanded ? "Less" : "More"}</span>
            {isExpanded ? <CaretUp /> : <CaretDown />}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-1">
        {displayedItems.map((item) => {
          const { task, project } = item;
          const projectName = project?.name || "Project";
          const projectColor = project?.color || "#5e6ad2";
          const projectId = "project_id" in task ? task.project_id : project.id;
          const navUrl = getProjectNavUrl(projectId);
          const checklistSummary = "checklist_summary" in task ? task.checklist_summary : undefined;

          return (
            <Link
              key={task.id}
              href={navUrl}
              className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-md hover:bg-surface-hover transition-colors group/rec cursor-pointer border border-transparent hover:border-border"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: projectColor }}
                />
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-medium text-muted-foreground group-hover/rec:text-foreground transition-colors truncate">
                      {task.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground/80">
                    <span>{projectName}</span>
                    {item.reason_tag && (
                      <>
                        <span>·</span>
                        <span>{item.reason_tag}</span>
                      </>
                    )}
                    {checklistSummary && checklistSummary.total > 0 && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <CheckSquare className="size-3" />
                          {checklistSummary.completed}/{checklistSummary.total}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <DueDateText dateStr={task.due_date} />
                <PriorityBadge priority={task.priority} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
