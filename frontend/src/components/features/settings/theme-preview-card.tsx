"use client";

import { Check } from "@phosphor-icons/react";
import { ThemeMode } from "@/components/providers/theme-provider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ThemePreviewCardProps {
  mode: ThemeMode;
  title: string;
  subtitle: string;
  badge?: string;
  isSelected: boolean;
  onSelect: () => void;
  accentColor: string;
}

const THEME_PALETTES: Record<
  ThemeMode,
  { canvas: string; sidebar: string; column: string; card: string; text: string; border: string }
> = {
  graphite: {
    canvas: "#08090a",
    sidebar: "#0f1011",
    column: "#141516",
    card: "#18191a",
    text: "#f7f8f8",
    border: "#23252a",
  },
  dark: {
    canvas: "#010102",
    sidebar: "#090a0b",
    column: "#101113",
    card: "#151618",
    text: "#f7f8f8",
    border: "#23252a",
  },
  light: {
    canvas: "#f5f5f6",
    sidebar: "#ededf0",
    column: "#e6e6eb",
    card: "#ffffff",
    text: "#09090b",
    border: "rgba(0, 0, 0, 0.08)",
  },
};

export function ThemePreviewCard({
  mode,
  title,
  subtitle,
  badge,
  isSelected,
  onSelect,
  accentColor,
}: ThemePreviewCardProps) {
  const palette = THEME_PALETTES[mode] || THEME_PALETTES.graphite;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "group/theme p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-3 outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        isSelected
          ? "bg-surface-l3 border-primary/70 shadow-elevation-hover"
          : "bg-surface-l2 border-border hover:bg-surface-l3 hover:border-border-strong"
      )}
    >
      {/* Miniature Application Mockup */}
      <div
        className="w-full h-28 rounded-md p-2 flex gap-2 overflow-hidden"
        style={{ backgroundColor: palette.canvas, border: `1px solid ${palette.border}` }}
      >
        <div
          className="w-7 h-full rounded-[4px] p-1.5 flex flex-col gap-1.5 shrink-0"
          style={{ backgroundColor: palette.sidebar }}
        >
          <div className="size-2.5 rounded-[3px]" style={{ backgroundColor: accentColor }} />
          <div className="w-full h-1 rounded-[1px] opacity-40" style={{ backgroundColor: palette.text }} />
          <div className="w-3/4 h-1 rounded-[1px] opacity-25" style={{ backgroundColor: palette.text }} />
        </div>

        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <div
            className="w-full h-3.5 rounded-[4px] px-1.5 flex items-center justify-between"
            style={{ backgroundColor: palette.column }}
          >
            <div className="w-10 h-1 rounded-[1px] opacity-60" style={{ backgroundColor: palette.text }} />
            <div className="w-2.5 h-1 rounded-[1px]" style={{ backgroundColor: accentColor }} />
          </div>

          <div className="flex-1 flex gap-1.5 min-w-0">
            <div
              className="flex-1 h-full rounded-[4px] p-1.5 flex flex-col gap-1.5"
              style={{ backgroundColor: palette.column }}
            >
              <div className="w-6 h-1 rounded-[1px] opacity-50" style={{ backgroundColor: palette.text }} />
              <div
                className="w-full h-3.5 rounded-[3px] p-1 flex items-center"
                style={{ backgroundColor: palette.card }}
              >
                <div className="w-4 h-0.5 rounded-[1px]" style={{ backgroundColor: accentColor }} />
              </div>
              <div
                className="w-full h-3 rounded-[3px]"
                style={{ backgroundColor: palette.card }}
              />
            </div>

            <div
              className="flex-1 h-full rounded-[4px] p-1.5 flex flex-col gap-1.5"
              style={{ backgroundColor: palette.column }}
            >
              <div className="w-5 h-1 rounded-[1px] opacity-50" style={{ backgroundColor: palette.text }} />
              <div
                className="w-full h-3.5 rounded-[3px]"
                style={{ backgroundColor: palette.card }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Label and Selected Indicator */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[14px] font-medium text-foreground">{title}</span>
            {badge && (
              <Badge variant="accent" className="text-[10px] px-1.5 py-0">
                {badge}
              </Badge>
            )}
          </div>
          <p className="text-[12px] text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
        {isSelected && (
          <div className="size-5 rounded-full bg-primary flex items-center justify-center text-primary-foreground shrink-0">
            <Check weight="bold" className="size-3" />
          </div>
        )}
      </div>
    </button>
  );
}
