"use client";

import { useMemo } from "react";
import { Check, CaretDown, Sparkle, Robot } from "@phosphor-icons/react";
import type { ProviderConfig } from "@/lib/api/services/providers.service";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ModelSelectorDropdownProps {
  providers: ProviderConfig[];
  selectedProviderId: string | null;
  onSelectProvider: (id: string) => void;
  disabled?: boolean;
}

function getProviderTheme(providerName: string): { bg: string; text: string; dot: string; label: string } {
  const p = providerName.toLowerCase();
  if (p.includes("openai") || p.includes("gpt")) {
    return {
      bg: "bg-semantic-success-subtle border-semantic-success/25",
      text: "text-semantic-success",
      dot: "bg-semantic-success",
      label: "OpenAI",
    };
  }
  if (p.includes("anthropic") || p.includes("claude")) {
    return {
      bg: "bg-semantic-warning-subtle border-semantic-warning/25",
      text: "text-semantic-warning",
      dot: "bg-semantic-warning",
      label: "Anthropic",
    };
  }
  if (p.includes("google") || p.includes("gemini")) {
    return {
      bg: "bg-semantic-info-subtle border-semantic-info/25",
      text: "text-semantic-info",
      dot: "bg-semantic-info",
      label: "Google",
    };
  }
  if (p.includes("groq")) {
    return {
      bg: "bg-surface-l3 border-theme-subtle",
      text: "text-theme-secondary",
      dot: "bg-semantic-warning",
      label: "Groq",
    };
  }
  if (p.includes("ollama")) {
    return {
      bg: "bg-surface-l3 border-theme-subtle",
      text: "text-theme-secondary",
      dot: "bg-theme-tertiary",
      label: "Ollama",
    };
  }
  if (p.includes("openrouter")) {
    return {
      bg: "bg-brand-accent-subtle border-brand-accent/25",
      text: "text-brand-accent",
      dot: "bg-brand-accent",
      label: "OpenRouter",
    };
  }
  return {
    bg: "bg-brand-accent-subtle border-brand-accent/25",
    text: "text-brand-accent",
    dot: "bg-brand-accent",
    label: providerName || "Custom",
  };
}

export function ModelSelectorDropdown({
  providers,
  selectedProviderId,
  onSelectProvider,
  disabled = false,
}: ModelSelectorDropdownProps) {
  const currentProvider = useMemo(() => {
    if (!selectedProviderId) return null;
    return providers.find((p) => p.id === selectedProviderId) || null;
  }, [providers, selectedProviderId]);

  const defaultProvider = useMemo(() => {
    return providers.find((p) => p.is_default) || null;
  }, [providers]);

  const activeTheme = useMemo(() => {
    if (!currentProvider) {
      return defaultProvider
        ? getProviderTheme(defaultProvider.provider)
        : {
            bg: "bg-brand-accent/10 border-brand-accent/20",
            text: "text-brand-accent",
            dot: "bg-brand-accent",
            label: "Auto",
          };
    }
    return getProviderTheme(currentProvider.provider);
  }, [currentProvider, defaultProvider]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="group h-7 gap-1.5 px-2.5 text-[12px] font-medium text-theme-secondary hover:text-theme-primary"
          aria-label="Select AI Model"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${activeTheme.dot} shrink-0 animate-pulse`} />
          <span className="text-[11px] font-mono uppercase tracking-wider text-theme-tertiary">
            {activeTheme.label}
          </span>
          <span className="text-theme-tertiary/40">/</span>
          <span className="font-semibold text-theme-primary truncate max-w-[140px] sm:max-w-[200px]">
            {currentProvider ? currentProvider.model : providers.length === 0 ? "No Model" : "Auto (Default)"}
          </span>
          <CaretDown className="w-3.5 h-3.5 text-theme-tertiary group-hover:text-theme-secondary transition-transform duration-150 shrink-0 ml-0.5" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-72 max-h-80 overflow-y-auto bg-surface-l4 border-theme-default p-1.5 text-theme-primary"
      >
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10.5px] font-mono font-semibold uppercase tracking-wider text-theme-tertiary flex items-center justify-between border-b border-theme-subtle mb-1">
          <span>Available AI Models</span>
          <span className="text-[10px] text-theme-tertiary lowercase font-normal">
            {providers.length === 0 ? "0 options" : `${providers.length + 1} options`}
          </span>
        </DropdownMenuLabel>

        {providers.length === 0 ? (
          <div className="px-3 py-4 text-center space-y-2">
            <p className="text-xs text-theme-secondary font-medium">
              No AI models configured yet
            </p>
            <p className="text-[11px] text-theme-tertiary">
              Set up an AI provider in Settings to start chatting.
            </p>
            <a
              href="/settings?tab=ai"
              className="inline-block text-[11px] font-medium text-brand-accent hover:underline"
            >
              Go to Settings →
            </a>
          </div>
        ) : (
          <>
            {/* Auto / Default Option */}
            <DropdownMenuItem
              onSelect={() => onSelectProvider("")}
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[12.5px] font-medium cursor-pointer ${
                !selectedProviderId
                  ? "bg-surface-hover text-theme-primary font-semibold"
                  : "text-theme-secondary"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-6 h-6 rounded-md bg-brand-accent/10 border border-brand-accent/20 flex items-center justify-center text-brand-accent shrink-0">
                  <Sparkle className="w-3.5 h-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="truncate text-theme-primary font-semibold">Auto (Default Provider)</span>
                  <span className="text-[11px] text-theme-tertiary truncate">
                    {defaultProvider
                      ? `${defaultProvider.provider} · ${defaultProvider.model}`
                      : "Uses server default / .env config"}
                  </span>
                </div>
              </div>
              {!selectedProviderId && (
                <Check className="w-4 h-4 text-brand-accent shrink-0" />
              )}
            </DropdownMenuItem>

            <DropdownMenuSeparator className="my-1" />
          </>
        )}

        {/* List of Configured Providers */}
        {providers.map((p) => {
          const isSelected = selectedProviderId === p.id;
          const theme = getProviderTheme(p.provider);

          return (
            <DropdownMenuItem
              key={p.id}
              onSelect={() => onSelectProvider(p.id)}
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[12.5px] font-medium cursor-pointer ${
                isSelected
                  ? "bg-surface-hover text-theme-primary font-semibold"
                  : "text-theme-secondary"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${theme.bg} ${theme.text}`}
                >
                  <Robot className="w-3.5 h-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium text-theme-primary">
                      {p.model}
                    </span>
                    {p.is_default && (
                      <Badge variant="outline" className="px-1.5 py-0 text-[9.5px] font-mono uppercase">
                        Default
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-theme-tertiary truncate">
                    {theme.label}
                  </span>
                </div>
              </div>
              {isSelected && (
                <Check className="w-4 h-4 text-brand-accent shrink-0" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
