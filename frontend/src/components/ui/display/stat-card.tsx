"use client";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  color?: string;
  className?: string;
}

export function StatCard({ label, value, color, className }: StatCardProps) {
  return (
    <Card className={cn("p-3 bg-surface-l3 border-border gap-1 shadow-none", className)}>
      <div className="text-lg font-semibold text-foreground font-mono leading-tight">{value}</div>
      <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 truncate">
        {color && (
          <span
            className="size-2 rounded-full shrink-0"
            style={{ backgroundColor: color }}
          />
        )}
        <span className="truncate">{label}</span>
      </div>
    </Card>
  );
}
