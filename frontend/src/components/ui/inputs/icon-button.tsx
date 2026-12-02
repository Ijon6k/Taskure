"use client";

import React, { ButtonHTMLAttributes } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ComponentType<{ className?: string }> | React.ReactNode;
  variant?: "ghost" | "secondary" | "danger" | "outline";
  size?: "sm" | "md";
  title?: string;
  label?: string;
}

export function IconButton({
  icon: Icon,
  variant = "ghost",
  size = "md",
  title,
  label,
  className,
  disabled,
  ...props
}: IconButtonProps) {
  const resolvedTitle = title || label;

  return (
    <Button
      type={props.type ?? "button"}
      variant={variant}
      size={size === "sm" ? "icon-sm" : "icon"}
      title={resolvedTitle}
      aria-label={props["aria-label"] || resolvedTitle}
      disabled={disabled}
      className={cn(
        variant === "danger" && "border-transparent bg-transparent hover:bg-destructive/15",
        className
      )}
      {...props}
    >
      {React.isValidElement(Icon) ? (
        Icon
      ) : typeof Icon === "function" ? (
        <Icon className={size === "sm" ? "size-3.5" : "size-4"} />
      ) : null}
    </Button>
  );
}
