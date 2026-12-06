"use client";

import { useState, useEffect } from "react";
import { ArrowUp, ArrowDown, Check, SquaresFour } from "@phosphor-icons/react";
import { ColumnData, api } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";

interface ReorderColumnsModalProps {
  isOpen: boolean;
  columns: ColumnData[];
  onClose: () => void;
  onSuccess: () => void;
}

export function ReorderColumnsModal({
  isOpen,
  columns: initialColumns,
  onClose,
  onSuccess,
}: ReorderColumnsModalProps) {
  const [columns, setColumns] = useState<ColumnData[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setColumns([...initialColumns].sort((a, b) => a.position - b.position));
    }
  }, [isOpen, initialColumns]);

  const handleMove = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= columns.length) return;

    const updated = [...columns];
    const itemA = updated[index];
    const itemB = updated[targetIndex];
    if (itemA && itemB) {
      updated[index] = itemB;
      updated[targetIndex] = itemA;
      setColumns(updated);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await Promise.all(
        columns.map((col, idx) => api.updateColumn(col.id, { position: idx }))
      );
      toast.success("Column order saved!");
      onSuccess();
      onClose();
    } catch {
      toast.error("Failed to save column order.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="max-w-md bg-surface-l5 border-border-strong">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[16px]">
            <SquaresFour className="size-4 text-primary" />
            <span>Reorder Columns</span>
          </DialogTitle>
          <DialogDescription className="text-[12.5px]">
            Use the arrows to adjust column order for mobile and desktop.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 max-h-[50vh] overflow-y-auto pr-1">
          {columns.map((col, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === columns.length - 1;

            return (
              <div
                key={col.id}
                className="flex items-center justify-between p-2.5 bg-surface-l3 border border-border rounded-md text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: col.color || "#5e6ad2" }}
                  />
                  <span className="font-medium text-foreground truncate">{col.name}</span>
                  <span className="text-xs text-muted-foreground font-mono">
                    ({col.tasks?.length || 0})
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    disabled={isFirst}
                    onClick={() => handleMove(idx, "up")}
                    title="Move Up"
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    disabled={isLast}
                    onClick={() => handleMove(idx, "down")}
                    title="Move Down"
                  >
                    <ArrowDown />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter className="pt-2 border-t border-border">
          <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Spinner data-icon="inline-start" /> : <Check data-icon="inline-start" />}
            <span>{isSaving ? "Saving..." : "Save Order"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
