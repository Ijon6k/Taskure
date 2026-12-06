"use client";

import { ArrowsDownUp, Check } from "@phosphor-icons/react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { BoardFilterState } from "@/lib/filter-tasks";
import { cn } from "@/lib/utils";

interface BoardSortDropdownProps {
  filters: BoardFilterState;
  onChangeFilters: (filters: BoardFilterState) => void;
}

export function BoardSortDropdown({ filters, onChangeFilters }: BoardSortDropdownProps) {
  const sortOptions = [
    { key: "position", label: "Board order" },
    { key: "due_date", label: "Due date" },
    { key: "priority", label: "Priority" },
    { key: "title", label: "Title (A-Z)" },
    { key: "updated", label: "Recently updated" },
  ];

  const isCustomSort = filters.sortBy !== "position";
  const activeSortLabel = sortOptions.find((o) => o.key === filters.sortBy)?.label;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          size={isCustomSort ? "default" : "icon"}
          className="shrink-0"
          title={isCustomSort ? `Sorted by: ${activeSortLabel}` : "Sort tasks"}
        >
          <ArrowsDownUp className={cn("size-3.5", isCustomSort ? "text-primary" : "text-muted-foreground")} />
          {isCustomSort && (
            <span className="text-xs font-medium text-primary">
              {activeSortLabel}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-[180px]">
        <DropdownMenuLabel>Sort tasks by</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {sortOptions.map((opt) => {
            const isSelected = filters.sortBy === opt.key;
            return (
              <DropdownMenuItem
                key={opt.key}
                onClick={() => onChangeFilters({ ...filters, sortBy: opt.key })}
                className="justify-between text-xs"
              >
                <span>{opt.label}</span>
                {isSelected && <Check weight="bold" className="size-3.5 text-primary" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
