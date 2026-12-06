"use client";

import React from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface ModalContainerProps {
  isOpen: boolean;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
  className?: string;
}

export function ModalContainer({
  isOpen,
  onClose,
  maxWidth = "max-w-[420px]",
  children,
  className,
}: ModalContainerProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn(
          "bg-surface-l5 border-border-strong p-5 gap-4 select-none",
          maxWidth,
          className
        )}
      >
        <DialogTitle className="sr-only">Dialog</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
