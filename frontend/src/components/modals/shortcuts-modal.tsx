"use client";

import { Keyboard } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: "N", description: "Create new project modal" },
  { key: "/", description: "Focus search bar" },
  { key: "Esc", description: "Cancel task/column creation or close modal" },
  { key: "?", description: "Toggle keyboard shortcuts guide" },
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[420px] bg-surface-l5 border-border-strong">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-md bg-brand-accent-subtle flex items-center justify-center text-primary">
              <Keyboard className="size-4" />
            </div>
            <div>
              <DialogTitle className="text-[15px]">Keyboard Shortcuts</DialogTitle>
              <DialogDescription className="text-[12px]">
                Quick navigation hotkeys
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          {SHORTCUTS.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between p-2.5 bg-surface-l4 border border-border rounded-md text-[13px]"
            >
              <span className="text-foreground font-medium">{item.description}</span>
              <kbd className="px-2 py-0.5 bg-surface-l2 border border-border rounded-[5px] text-[11px] font-mono text-primary font-semibold">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-border text-center text-[11px] text-muted-foreground">
          Press <kbd className="px-1.5 py-0.5 bg-surface-l2 rounded border border-border text-foreground">Esc</kbd> anytime to close
        </div>
      </DialogContent>
    </Dialog>
  );
}
