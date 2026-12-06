"use client";

import { Warning } from "@phosphor-icons/react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface DeleteConfirmDialogProps {
  isOpen: boolean;
  count: number;
  itemTitle?: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmDialog({
  isOpen,
  count,
  itemTitle,
  onConfirm,
  onCancel,
}: DeleteConfirmDialogProps) {
  const isBulk = count > 1;

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent className="max-w-md bg-surface-l2 border-theme-subtle">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-semantic-danger-subtle flex items-center justify-center shrink-0">
              <Warning className="w-5 h-5 text-semantic-danger" />
            </div>
            <div>
              <AlertDialogTitle>
                {isBulk ? `Delete ${count} Assets?` : "Delete Asset?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone.
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <p className="text-[13px] text-theme-secondary leading-relaxed bg-surface-l1 p-3 rounded-md border border-theme-subtle">
          {isBulk ? (
            <span>
              Are you sure you want to permanently delete <strong>{count} selected items</strong> from project resources?
            </span>
          ) : (
            <span>
              Are you sure you want to delete &quot;<strong>{itemTitle || "this asset"}</strong>&quot;?
            </span>
          )}
        </p>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {isBulk ? `Delete ${count} Assets` : "Delete Asset"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
