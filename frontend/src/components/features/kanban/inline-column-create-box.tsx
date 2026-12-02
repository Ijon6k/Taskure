"use client";

import { Plus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

interface InlineColumnCreateBoxProps {
  isAddingColumn: boolean;
  newColumnName: string;
  isSubmitting: boolean;
  hasColumns: boolean;
  onColumnNameChange: (val: string) => void;
  onStartAdding: () => void;
  onCancelAdding: () => void;
  onSubmitColumn: () => void;
}

export function InlineColumnCreateBox({
  isAddingColumn,
  newColumnName,
  isSubmitting,
  hasColumns,
  onColumnNameChange,
  onStartAdding,
  onCancelAdding,
  onSubmitColumn,
}: InlineColumnCreateBoxProps) {
  if (isAddingColumn) {
    return (
      <Card className="w-[calc(100vw-2.5rem)] md:w-[350px] md:min-w-[350px] shrink-0 self-start p-3 bg-surface-l2 border-border gap-2.5 shadow-none animate-in fade-in duration-100 snap-center">
        <Input
          type="text"
          autoFocus
          value={newColumnName}
          onChange={(e) => onColumnNameChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmitColumn();
            if (e.key === "Escape") onCancelAdding();
          }}
          placeholder="Column name..."
          className="h-8 text-[13px]"
        />
        <div className="flex items-center justify-end gap-1.5 pt-0.5">
          <Button type="button" variant="ghost" size="xs" onClick={onCancelAdding}>
            Cancel
          </Button>
          <Button
            type="button"
            size="xs"
            onClick={onSubmitColumn}
            disabled={!newColumnName.trim() || isSubmitting}
          >
            Create
          </Button>
        </div>
      </Card>
    );
  }

  if (!hasColumns) return null;

  return (
    <Button
      type="button"
      variant="outline"
      onClick={onStartAdding}
      className="w-[calc(100vw-2.5rem)] md:w-[350px] md:min-w-[350px] shrink-0 h-9 self-start border-dashed bg-surface-l1/40 hover:bg-surface-l2 text-[12px] snap-center"
    >
      <Plus data-icon="inline-start" />
      <span>Add column</span>
    </Button>
  );
}
