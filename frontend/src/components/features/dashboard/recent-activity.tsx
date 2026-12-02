"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ProjectSummaryData } from "@/lib/api";
import { useTheme } from "@/components/providers/theme-provider";
import { Skeleton } from "@/components/ui/skeleton";

interface RecentActivityProps {
  projects: ProjectSummaryData[];
  limit?: number;
  loading?: boolean;
}

function relativeTime(dateStr?: string): string {
  if (!dateStr) return "";
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  } catch {
    return "";
  }
}

export function RecentActivity({ projects, limit = 5, loading }: RecentActivityProps) {
  const { getProjectNavUrl } = useTheme();

  if (loading) {
    return (
      <div className="flex flex-col gap-1">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-2.5 py-2.5 px-2">
            <Skeleton className="size-1.5 rounded-full" />
            <Skeleton className="flex-1 h-4" />
            <Skeleton className="w-16 h-3" />
          </div>
        ))}
      </div>
    );
  }

  const recent = [...projects]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, limit);

  if (recent.length === 0) return null;

  return (
    <div className="flex flex-col gap-0.5">
      {recent.map((project) => {
        const projectColor = project.color || "#5e6ad2";
        const time = relativeTime(project.updated_at);
        const navUrl = getProjectNavUrl(project.id);

        return (
          <Link
            key={project.id}
            href={navUrl}
            className="flex items-center gap-2.5 px-2.5 py-2.5 rounded-md hover:bg-surface-hover transition-colors group/act cursor-pointer"
          >
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: projectColor }}
            />
            <span className="flex-1 text-[14px] text-muted-foreground group-hover/act:text-foreground transition-colors truncate">
              {project.name}
            </span>
            {time && (
              <span className="text-[12.5px] text-muted-foreground/80 shrink-0 font-mono">
                {time}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
