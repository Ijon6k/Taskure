"use client";

import { useState } from "react";
import { Plus, X } from "@phosphor-icons/react";
import { ChecklistItemData } from "@/lib/api";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface TaskSubtasksSectionProps {
  checklistItems: ChecklistItemData[];
  onToggleItem: (item: ChecklistItemData) => void;
  onDeleteItem: (itemId: string) => void;
  onAddItem: (title: string) => void;
}

export function TaskSubtasksSection({
  checklistItems,
  onToggleItem,
  onDeleteItem,
  onAddItem,
}: TaskSubtasksSectionProps) {
  const [newTitle, setNewTitle] = useState("");

  const completedCount = checklistItems.filter((i) => i.is_completed).length;
  const progressPercent =
    checklistItems.length > 0 ? Math.round((completedCount / checklistItems.length) * 100) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddItem(newTitle.trim());
    setNewTitle("");
  };

  return (
    <div className="flex flex-col gap-3 pt-1">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider">
          Subtasks
        </div>
        <div className="text-[12px] font-mono text-muted-foreground">
          {completedCount}/{checklistItems.length}
        </div>
      </div>

      {checklistItems.length > 0 && (
        <div className="w-full bg-surface-l3 h-1 rounded-full overflow-hidden">
          <div
            className="bg-semantic-success h-full transition-all duration-300 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}

      <div className="flex flex-col gap-1">
        {checklistItems.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between py-1 px-2 hover:bg-surface-hover rounded-md group transition-colors"
          >
            <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
              <Checkbox
                checked={item.is_completed}
                onCheckedChange={() => onToggleItem(item)}
              />
              <span
                className={
                  item.is_completed
                    ? "truncate text-[13px] line-through text-muted-foreground"
                    : "truncate text-[13px] text-foreground"
                }
              >
                {item.title}
              </span>
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onDeleteItem(item.id)}
              className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100"
              aria-label="Delete subtask"
            >
              <X />
            </Button>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-1">
        <Input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a subtask…"
          className="h-8 text-[13px] bg-surface-l3"
        />
        <Button
          type="submit"
          variant="secondary"
          size="icon"
          disabled={!newTitle.trim()}
          aria-label="Add subtask"
        >
          <Plus />
        </Button>
      </form>

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Completing subtasks won’t move the task — you stay in control of its status.
      </p>
    </div>
  );
}
