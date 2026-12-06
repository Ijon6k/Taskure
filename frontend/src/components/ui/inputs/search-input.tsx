"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  className,
}: SearchInputProps) {
  return (
    <InputGroup className={cn("h-8 border-border bg-surface-l1", className)}>
      <InputGroupAddon align="inline-start">
        <MagnifyingGlass className="text-muted-foreground" />
      </InputGroupAddon>
      <InputGroupInput
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-[13px]"
      />
    </InputGroup>
  );
}
