"use client";

import { useState, useEffect, useRef } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { FormInput } from "@/components/ui/form-input";

interface ConfirmDeleteProjectModalProps {
  isOpen: boolean;
  projectName: string;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDeleteProjectModal({
  isOpen,
  projectName,
  isPending,
  onConfirm,
  onClose,
}: ConfirmDeleteProjectModalProps) {
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const isMatch = inputValue === projectName;

  useEffect(() => {
    if (isOpen) {
      setInputValue("");
      const id = setTimeout(() => inputRef.current?.focus(), 100);
      return () => clearTimeout(id);
    }
  }, [isOpen]);

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && !isPending && onClose()}>
      <AlertDialogContent className="max-w-[420px] bg-surface-l5 border-border-strong">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete project</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently delete <strong className="text-foreground font-medium">{projectName}</strong> and all of its columns, tasks, and attachments.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <FormInput
          ref={inputRef}
          label={`Type "${projectName}" to confirm`}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={projectName}
          autoComplete="off"
          spellCheck={false}
          disabled={isPending}
          className={inputValue && !isMatch ? "border-destructive/60" : undefined}
        />

        <AlertDialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={!isMatch || isPending}
          >
            {isPending && <Spinner data-icon="inline-start" />}
            <span>{isPending ? "Deleting..." : "Delete project"}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
