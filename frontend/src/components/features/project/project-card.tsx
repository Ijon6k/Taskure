"use client";

import { memo, useMemo } from "react";
import Link from "next/link";
import { PushPin, DotsThreeVertical, DownloadSimple, GearSix } from "@phosphor-icons/react";
import { formatDistanceToNow } from "date-fns";
import { ProjectSummaryData, useUpdateProject } from "@/lib/api";
import { useTheme } from "@/components/providers/theme-provider";
import { useUIStore } from "@/store/use-ui-store";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ProjectCardProps {
  project: ProjectSummaryData;
  variant?: "grid" | "compact";
  className?: string;
  onEdit?: (project: ProjectSummaryData) => void;
  onExport?: (project: ProjectSummaryData) => void;
  isExporting?: boolean;
}

function relativeTime(dateStr: string): string {
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  } catch {
    return "";
  }
}

export const ProjectCard = memo(function ProjectCard({
  project,
  variant = "grid",
  className,
  onEdit,
  onExport,
  isExporting = false,
}: ProjectCardProps) {
  const { getProjectNavUrl } = useTheme();
  const openEditProject = useUIStore((s) => s.openEditProject);
  const updateProjectMutation = useUpdateProject();

  const handleTogglePin = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (project.status === "completed" || project.status === "archived" || project.is_archived) {
      toast.info("Completed or archived projects cannot be pinned.");
      return;
    }
    const newPinnedState = !project.is_pinned;
    updateProjectMutation.mutate(
      { id: project.id, data: { is_pinned: newPinnedState } },
      {
        onSuccess: () => {
          toast.success(newPinnedState ? "Project pinned to top!" : "Project unpinned");
        },
        onError: (err) => {
          toast.error("Failed to update pin status: " + err.message);
        },
      }
    );
  };

  const handleOpenSettings = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onEdit) {
      onEdit(project);
    } else {
      openEditProject(project);
    }
  };

  const { columnsWithCounts, totalTasks, projectColor, lastUpdated } = useMemo(() => {
    const cols = (project.columns || []).map((col) => ({
      id: col.id,
      name: col.name,
      color: col.color,
      count: col.task_count ?? 0,
      behavior: col.behavior,
    }));
    const total = cols.reduce((sum, c) => sum + c.count, 0);
    return {
      columnsWithCounts: cols,
      totalTasks: total,
      projectColor: project.color || "#5e6ad2",
      lastUpdated: relativeTime(project.updated_at),
    };
  }, [project]);

  if (variant === "compact") {
    return (
      <Link
        href={getProjectNavUrl(project.id)}
        className="flex items-center justify-between py-2.5 px-2 rounded-md hover:bg-surface-hover transition-colors group cursor-pointer"
      >
        <div className="flex items-center gap-2.5 truncate">
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: projectColor }}
          />
          <span className="text-[14px] font-medium text-muted-foreground group-hover:text-foreground transition-colors truncate">
            {project.name}
          </span>
          {project.is_pinned && (
            <PushPin weight="fill" className="size-3 text-primary shrink-0" />
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[12px] text-muted-foreground mr-1">
            {totalTasks} {totalTasks === 1 ? "task" : "tasks"}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={handleTogglePin}
            className="opacity-0 group-hover:opacity-100"
            title={project.is_pinned ? "Unpin project" : "Pin project"}
          >
            <PushPin
              weight={project.is_pinned ? "fill" : "regular"}
              className={project.is_pinned ? "text-primary" : undefined}
            />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={handleOpenSettings}
            className="opacity-0 group-hover:opacity-100"
            title="Project settings"
          >
            <DotsThreeVertical />
          </Button>
        </div>
      </Link>
    );
  }

  return (
    <Card
      className={cn(
        "group/card h-[160px] p-4 bg-surface-l2 border-border hover:border-border-strong hover:bg-surface-l3 transition-colors shadow-none relative",
        className
      )}
    >
      <Link href={getProjectNavUrl(project.id)} className="flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="size-2.5 rounded-full shrink-0"
                style={{ backgroundColor: projectColor }}
              />
              <h3 className="text-[16px] font-semibold text-foreground transition-colors truncate">
                {project.name}
              </h3>
            </div>

            <div className="flex items-center gap-0.5 shrink-0 -mr-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={handleTogglePin}
                disabled={updateProjectMutation.isPending}
                className={cn(
                  project.is_pinned
                    ? "text-primary opacity-100"
                    : "text-muted-foreground hover:text-primary opacity-0 group-hover/card:opacity-100"
                )}
                title={project.is_pinned ? "Unpin project" : "Pin to top"}
              >
                <PushPin weight={project.is_pinned ? "fill" : "regular"} />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    className="text-muted-foreground hover:text-foreground opacity-0 group-hover/card:opacity-100"
                    title="Project actions"
                    aria-label="Project actions"
                  >
                    <DotsThreeVertical />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[180px]">
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onSelect={() => onExport?.(project)}
                      disabled={isExporting}
                    >
                      {isExporting ? <Spinner /> : <DownloadSimple />}
                      <span>{isExporting ? "Loading data…" : "Export JSON"}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => {
                        if (onEdit) {
                          onEdit(project);
                        } else {
                          openEditProject(project);
                        }
                      }}
                    >
                      <GearSix />
                      <span>Project settings</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="h-10 mb-3 overflow-hidden">
            {project.description ? (
              <p className="text-[13px] text-muted-foreground leading-snug line-clamp-2">
                {project.description}
              </p>
            ) : (
              <p className="text-[13px] text-muted-foreground/70 italic leading-snug">
                No description provided
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="w-full h-[3px] bg-surface-l1 rounded-full overflow-hidden flex gap-px mb-3">
            {totalTasks > 0 ? (
              columnsWithCounts.map((col) => {
                if (col.count === 0) return null;
                const widthPct = (col.count / totalTasks) * 100;
                return (
                  <div
                    key={col.id}
                    className="h-full"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: col.color || projectColor,
                      opacity: 0.85,
                    }}
                    title={`${col.name}: ${col.count}`}
                  />
                );
              })
            ) : (
              <div className="w-full h-full bg-surface-l1/40" />
            )}
          </div>

          <div className="flex items-center justify-between text-[12px] text-muted-foreground pt-0.5">
            <span>{totalTasks} {totalTasks === 1 ? "task" : "tasks"}</span>
            {lastUpdated && <span>{lastUpdated}</span>}
          </div>
        </div>
      </Link>
    </Card>
  );
});
