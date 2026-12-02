"use client";

import { useState } from "react";
import { TagChip } from "@/components/ui/tag-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ProjectTagsEditorProps {
  isEditingInline: boolean;
  tagsList: string[];
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  className?: string;
}

export function ProjectTagsEditor({
  isEditingInline,
  tagsList,
  onAddTag,
  onRemoveTag,
  className = "",
}: ProjectTagsEditorProps) {
  const [newTagInput, setNewTagInput] = useState("");

  const handleAdd = () => {
    const trimmed = newTagInput.trim();
    if (trimmed) {
      onAddTag(trimmed);
      setNewTagInput("");
    }
  };

  return (
    <div className={`flex flex-col gap-2 pt-1 ${className}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        {tagsList.map((tag, index) => (
          <TagChip
            key={`${tag}-${index}`}
            label={tag}
            onRemove={isEditingInline ? () => onRemoveTag(tag) : undefined}
          />
        ))}

        {isEditingInline && (
          <div className="flex items-center gap-1">
            <Input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder="+ Add tag..."
              className="h-7 px-2.5 text-[12px] font-mono w-24 sm:w-28 bg-surface-l3"
            />
            {newTagInput.trim() && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={handleAdd}
                className="font-mono"
              >
                Add
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
