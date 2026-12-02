"use client";

import { ArrowsDownUp } from "@phosphor-icons/react";
import { ColumnData } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface KanbanMobileTabBarProps {
  columns: ColumnData[];
  activeTabColId: string | null;
  onScrollToColumn: (colId: string) => void;
  onOpenReorderModal: () => void;
}

export function KanbanMobileTabBar({
  columns,
  activeTabColId,
  onScrollToColumn,
  onOpenReorderModal,
}: KanbanMobileTabBarProps) {
  if (columns.length === 0) return null;

  return (
    <div className="md:hidden flex items-center justify-between px-3 py-1.5 bg-surface-l1 border-b border-border shrink-0 z-10">
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
        {columns.map((col) => {
          const isSelected = activeTabColId === col.id;
          const taskCount = col.tasks?.length || 0;
          return (
            <Button
              key={col.id}
              type="button"
              variant={isSelected ? "default" : "secondary"}
              size="xs"
              onClick={() => onScrollToColumn(col.id)}
              className={cn(
                "rounded-full shrink-0 gap-1.5",
                !isSelected && "text-muted-foreground"
              )}
            >
              <span
                className="size-2 rounded-full shrink-0"
                style={{ backgroundColor: col.color || "#5e6ad2" }}
              />
              <span>{col.name}</span>
              <Badge
                variant={isSelected ? "secondary" : "outline"}
                className="px-1.5 py-0 text-[10px] font-mono"
              >
                {taskCount}
              </Badge>
            </Button>
          );
        })}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onOpenReorderModal}
        className="shrink-0 ml-1"
        title="Reorder Columns"
      >
        <ArrowsDownUp />
      </Button>
    </div>
  );
}
