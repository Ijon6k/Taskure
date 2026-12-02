"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

export interface FilterOption<T extends string = string> {
  key: T;
  label: string;
}

interface FilterPillsProps<T extends string = string> {
  options: (FilterOption<T> | T)[];
  activeKey: T;
  onChange: (key: T) => void;
  className?: string;
}

export function FilterPills<T extends string = string>({
  options,
  activeKey,
  onChange,
  className,
}: FilterPillsProps<T>) {
  return (
    <ToggleGroup
      type="single"
      value={activeKey}
      onValueChange={(val) => {
        if (val) onChange(val as T);
      }}
      className={cn("flex items-center gap-1", className)}
    >
      {options.map((opt) => {
        const key = typeof opt === "string" ? opt : opt.key;
        const label = typeof opt === "string" ? opt : opt.label;
        const isActive = activeKey === key;

        return (
          <ToggleGroupItem
            key={key}
            value={key}
            size="sm"
            className={cn(
              "h-7 px-2.5 rounded-md text-xs font-medium capitalize transition-colors",
              isActive
                ? "bg-surface-l3 text-foreground border border-border shadow-none"
                : "text-muted-foreground hover:text-foreground hover:bg-surface-hover border border-transparent"
            )}
          >
            {label}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
