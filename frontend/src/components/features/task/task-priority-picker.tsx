"use client";

import { PRIORITIES } from "@/lib/helpers";
import { RankInsigniaIcon } from "@/components/ui/display/priority-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TaskPriorityPickerProps {
  priority: string;
  isEditing?: boolean;
  compact?: boolean;
  onChange: (priority: string) => void;
}

export function TaskPriorityPicker({
  priority,
  isEditing = true,
  compact = false,
  onChange,
}: TaskPriorityPickerProps) {
  const priorityList = Object.values(PRIORITIES);
  const currentPriority = (priority || "none").toLowerCase();

  if (compact) {
    return (
      <div className="flex items-center gap-1 flex-wrap">
        {priorityList.map((p) => {
          const isSelected = currentPriority === p.id;
          return (
            <Button
              key={p.id}
              type="button"
              variant={isSelected ? "secondary" : "ghost"}
              size="xs"
              disabled={!isEditing}
              onClick={() => isEditing && onChange(p.id)}
              title={`Priority: ${p.label}`}
              className={cn(
                "h-6 px-2 text-[11px] gap-1",
                isSelected ? "border-border-strong text-foreground" : "text-muted-foreground"
              )}
              style={{ color: p.id !== "none" ? p.color : undefined }}
            >
              {p.id !== "none" && <RankInsigniaIcon priority={p.id} className="size-3.5 shrink-0" />}
              <span>{p.label}</span>
            </Button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider">
        Priority
      </div>
      <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
        {priorityList.map((p) => {
          const isSelected = currentPriority === p.id;
          return (
            <Button
              key={p.id}
              type="button"
              variant={isSelected ? "secondary" : "ghost"}
              size="sm"
              disabled={!isEditing}
              onClick={() => isEditing && onChange(p.id)}
              className={cn(
                "text-[12.5px] gap-1.5",
                isSelected
                  ? "bg-surface-l3 border-border-strong text-foreground"
                  : "bg-surface-l2/60 text-muted-foreground opacity-80 hover:opacity-100"
              )}
              style={{ color: p.id !== "none" ? p.color : undefined }}
            >
              {p.id !== "none" && <RankInsigniaIcon priority={p.id} className="size-3.5 shrink-0" />}
              <span>{p.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
