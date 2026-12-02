"use client";

import { useState } from "react";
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

interface DeleteWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmDelete: () => Promise<void> | void;
}

const CONFIRMATION_PHRASE = "delete all my workspace";

export function DeleteWorkspaceModal({
  isOpen,
  onClose,
  onConfirmDelete,
}: DeleteWorkspaceModalProps) {
  const [typedPhrase, setTypedPhrase] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const isMatched = typedPhrase.trim().toLowerCase() === CONFIRMATION_PHRASE;

  const handleClose = () => {
    setTypedPhrase("");
    setIsDeleting(false);
    onClose();
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMatched || isDeleting) return;

    setIsDeleting(true);
    try {
      await onConfirmDelete();
      handleClose();
    } catch {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <AlertDialogContent className="max-w-[400px] bg-surface-l5 border-border-strong">
        <form onSubmit={handleConfirm} className="flex flex-col gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete workspace</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all projects, columns, tasks, and tags. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="p-3 bg-surface-l2 rounded-md border border-border">
            <FormInput
              label="Type delete all my workspace to confirm"
              type="text"
              value={typedPhrase}
              onChange={(e) => setTypedPhrase(e.target.value)}
              placeholder="delete all my workspace"
              className="font-mono text-[13px]"
              autoFocus
            />
          </div>

          <AlertDialogFooter>
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={!isMatched || isDeleting}
            >
              {isDeleting && <Spinner data-icon="inline-start" />}
              <span>{isDeleting ? "Deleting..." : "Delete workspace"}</span>
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
