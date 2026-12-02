"use client";

import { useState } from "react";
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  parseISO,
} from "date-fns";
import { Calendar, CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DatePickerPopoverProps {
  /** ISO 8601 date string, e.g. "2026-09-15" or full UTC ISO */
  value?: string | null;
  /** Called with ISO date string "YYYY-MM-DD" or null when cleared */
  onChange: (iso: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
}

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function parseDateSafe(value?: string | null): Date | null {
  if (!value) return null;
  try {
    const d = value.includes("T") ? parseISO(value) : new Date(value + "T00:00:00");
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export function DatePickerPopover({
  value,
  onChange,
  placeholder = "Pick a date",
  disabled = false,
}: DatePickerPopoverProps) {
  const selectedDate = parseDateSafe(value);
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(selectedDate ?? new Date());

  const handleSelectDay = (day: Date) => {
    onChange(format(day, "yyyy-MM-dd"));
    setOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
  };

  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const allDays = eachDayOfInterval({ start: calStart, end: calEnd });

  const displayLabel = selectedDate ? format(selectedDate, "MMM d, yyyy") : null;

  return (
    <Popover open={open} onOpenChange={(nextOpen) => !disabled && setOpen(nextOpen)}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "group w-full justify-start gap-2.5 px-3 py-2 h-9 bg-surface-l3 border-border hover:border-border-strong font-medium text-[13px]",
            open && "border-ring/70 ring-2 ring-ring/30"
          )}
        >
          <Calendar className="size-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
          <span className={cn("flex-1 text-left truncate", displayLabel ? "text-foreground" : "text-muted-foreground")}>
            {displayLabel ?? placeholder}
          </span>
          {displayLabel && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleClear(e as unknown as React.MouseEvent);
                }
              }}
              className="text-muted-foreground hover:text-destructive transition-colors"
              title="Clear date"
            >
              <X className="size-3.5" />
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" sideOffset={6} className="w-[280px] p-1 bg-surface-l4 border-border-strong shadow-elevation-l4">
        <div className="flex items-center justify-between px-3 pt-3 pb-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setViewMonth(subMonths(viewMonth, 1))}
            aria-label="Previous month"
          >
            <CaretLeft className="size-3.5" />
          </Button>

          <span className="text-[13px] font-semibold text-foreground tracking-tight">
            {format(viewMonth, "MMMM yyyy")}
          </span>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setViewMonth(addMonths(viewMonth, 1))}
            aria-label="Next month"
          >
            <CaretRight className="size-3.5" />
          </Button>
        </div>

        <div className="grid grid-cols-7 px-2.5 mb-1">
          {DAY_LABELS.map((d) => (
            <div key={d} className="text-center text-[10px] font-medium text-muted-foreground uppercase tracking-wider py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-0.5 px-2.5 pb-3">
          {allDays.map((day) => {
            const inMonth = isSameMonth(day, viewMonth);
            const selected = selectedDate ? isSameDay(day, selectedDate) : false;
            const today = isToday(day);

            return (
              <button
                key={day.toISOString()}
                type="button"
                onClick={() => handleSelectDay(day)}
                className={cn(
                  "relative w-full aspect-square flex items-center justify-center rounded-md text-[12px] font-medium transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/35",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : today
                      ? "text-primary ring-1 ring-primary/40 hover:bg-surface-hover"
                      : inMonth
                        ? "text-foreground hover:bg-surface-hover"
                        : "text-muted-foreground/60 hover:bg-surface-hover"
                )}
              >
                {format(day, "d")}
              </button>
            );
          })}
        </div>

        <div className="border-t border-border-subtle px-3 py-2 flex justify-between items-center">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              const today = new Date();
              setViewMonth(today);
              handleSelectDay(today);
            }}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
