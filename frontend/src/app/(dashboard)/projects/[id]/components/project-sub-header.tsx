"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CaretRight,
  CaretUpDown,
  Gear,
  FileText,
  SquaresFour,
  FolderOpen,
  Check,
  Notebook,
  Sparkle,
} from "@phosphor-icons/react";
import { ProjectData } from "@/lib/api";
import { useProjects } from "@/lib/api/queries/use-projects";
import { useTheme } from "@/components/providers/theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface ProjectSubHeaderProps {
  projectId: string;
  project?: ProjectData | null | undefined;
  onOpenEditProject?: ((project: ProjectData) => void) | undefined;
}

export function ProjectSubHeader({
  projectId,
  project,
  onOpenEditProject,
}: ProjectSubHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { getProjectNavUrl } = useTheme();
  const { data: projects = [] } = useProjects();

  const isOverview = pathname.endsWith("/overview");
  const isBoard = pathname.endsWith("/board") || pathname === `/projects/${projectId}`;
  const isResources = pathname.endsWith("/resources");
  const isNotebook = pathname.endsWith("/notebook");
  const isAI = pathname.includes("/ai");

  const tabs = [
    { label: "Overview", href: `/projects/${projectId}/overview`, icon: FileText, active: isOverview },
    { label: "Board", href: `/projects/${projectId}/board`, icon: SquaresFour, active: isBoard },
    { label: "Resources", href: `/projects/${projectId}/resources`, icon: FolderOpen, active: isResources },
    { label: "Notebook", href: `/projects/${projectId}/notebook`, icon: Notebook, active: isNotebook },
    { label: "AI", href: `/projects/${projectId}/ai`, icon: Sparkle, active: isAI },
  ];

  return (
    <header className="px-3 md:px-5 py-2 shrink-0 border-b border-border bg-surface-l1 select-none">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4">
        <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3 min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 min-w-0 w-full md:w-auto">
            <div className="flex items-center gap-1.5 text-xs md:text-[13px] font-medium min-w-0">
              <Link
                href="/projects"
                className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
              >
                Projects
              </Link>
              <CaretRight className="size-3.5 text-muted-foreground/70 shrink-0" />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-7 px-2 text-foreground font-medium min-w-0 gap-1.5"
                  >
                    <span className="truncate max-w-[150px] sm:max-w-[200px] md:max-w-[240px]">
                      {project?.name || "Loading..."}
                    </span>
                    <CaretUpDown className="size-3.5 text-muted-foreground shrink-0" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent className="w-64 max-h-72 overflow-y-auto" sideOffset={4} align="start">
                  <DropdownMenuLabel className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                    Switch Project
                  </DropdownMenuLabel>
                  <DropdownMenuGroup>
                    {projects.map((p) => {
                      const isSelected = p.id === projectId;
                      return (
                        <DropdownMenuItem
                          key={p.id}
                          onSelect={() => router.push(getProjectNavUrl(p.id))}
                          className={cn(
                            "justify-between text-[12px]",
                            isSelected && "bg-surface-hover text-foreground font-medium"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="size-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: p.color || "#5e6ad2" }}
                            />
                            <span className="truncate">{p.name}</span>
                          </div>
                          {isSelected && <Check weight="bold" className="size-3.5 text-primary shrink-0" />}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {onOpenEditProject && project && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onOpenEditProject(project)}
                className="shrink-0 md:hidden"
                title="Project Settings"
                aria-label="Project Settings"
              >
                <Gear className="size-3.5" />
              </Button>
            )}
          </div>

          <Separator orientation="vertical" className="hidden md:block h-3.5" />

          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar scrollbar-none py-0.5 min-w-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <Button
                  key={tab.href}
                  asChild
                  variant="ghost"
                  size="xs"
                  className={cn(
                    "h-7 px-2.5 text-[12px] font-medium shrink-0",
                    tab.active
                      ? "bg-surface-l2 text-foreground border border-border hover:bg-surface-l2"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  )}
                >
                  <Link href={tab.href}>
                    <Icon className={cn("size-3.5 shrink-0", tab.active && "text-primary")} />
                    <span>{tab.label}</span>
                  </Link>
                </Button>
              );
            })}
          </nav>
        </div>

        {onOpenEditProject && project && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onOpenEditProject(project)}
            className="hidden md:inline-flex shrink-0 ml-auto"
            title="Project Settings"
            aria-label="Project Settings"
          >
            <Gear className="size-4" />
          </Button>
        )}
      </div>
    </header>
  );
}
