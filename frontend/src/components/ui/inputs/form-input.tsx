"use client";

import React, { forwardRef, InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | undefined;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  ({ label, error, className, id, ...props }, ref) => {
    return (
      <Field data-invalid={error ? true : undefined} className="w-full gap-1.5">
        {label && (
          <FieldLabel
            {...(id !== undefined ? { htmlFor: id } : {})}
            className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider"
          >
            {label}
          </FieldLabel>
        )}
        <Input
          ref={ref}
          {...(id !== undefined ? { id } : {})}
          aria-invalid={error ? true : undefined}
          className={cn("bg-surface-l3", className)}
          {...props}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
    );
  }
);
FormInput.displayName = "FormInput";

export interface FormTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string | undefined;
}

export const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  ({ label, error, className, rows = 3, id, ...props }, ref) => {
    return (
      <Field data-invalid={error ? true : undefined} className="w-full gap-1.5">
        {label && (
          <FieldLabel
            {...(id !== undefined ? { htmlFor: id } : {})}
            className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider"
          >
            {label}
          </FieldLabel>
        )}
        <Textarea
          ref={ref}
          {...(id !== undefined ? { id } : {})}
          rows={rows}
          aria-invalid={error ? true : undefined}
          className={cn("bg-surface-l3 resize-none", className)}
          {...props}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
    );
  }
);
FormTextarea.displayName = "FormTextarea";

export interface FormSelectProps {
  label?: string | undefined;
  error?: string | undefined;
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  placeholder?: string | undefined;
  options: Array<{ label: string; value: string }>;
  className?: string | undefined;
  disabled?: boolean | undefined;
}

export function FormSelect({
  label,
  error,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  options,
  className,
  disabled,
}: FormSelectProps) {
  return (
    <Field data-invalid={error ? true : undefined} className="w-full gap-1.5">
      {label && (
        <FieldLabel className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </FieldLabel>
      )}
      <Select
        {...(value !== undefined ? { value } : {})}
        {...(defaultValue !== undefined ? { defaultValue } : {})}
        {...(onValueChange !== undefined ? { onValueChange } : {})}
        {...(disabled !== undefined ? { disabled } : {})}
      >
        <SelectTrigger className={cn("w-full bg-surface-l2", className)}>
          {placeholder ? <SelectValue placeholder={placeholder} /> : <SelectValue />}
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
