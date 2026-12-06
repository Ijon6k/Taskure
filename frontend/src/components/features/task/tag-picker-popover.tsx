"use client";

import { useState, useMemo } from "react";
import { Plus, MagnifyingGlass, Check, GearSix, Stack } from "@phosphor-icons/react";
import Link from "next/link";
import {
  CustomTag,
  getTagStyle,
  getGlobalCategories,
  getGlobalTags,
  getProjectTags,
  saveGlobalTag,
} from "@/lib/tags";
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";

interface TagPickerPopoverProps {
  labels: string[];
  onToggleLabel: (labelName: string) => void;
  onCreateProjectTag: (tagName: string, tagColor: string) => void;
  projectId?: string;
  trigger?: React.ReactNode;
}

export function TagPickerPopover({
  labels = [],
  onToggleLabel,
  onCreateProjectTag,
  projectId = "",
  trigger,
}: TagPickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newColor, setNewColor] = useState("#8A8F98");
  const [saveToWorkspace, setSaveToWorkspace] = useState(false);

  const globalCategories = useMemo(() => getGlobalCategories(), [open]);
  const globalTags = useMemo(() => getGlobalTags(), [open]);
  const projectTags = useMemo(() => (projectId ? getProjectTags(projectId) : []), [open, projectId]);

  const allAvailableTags = useMemo(() => {
    const map = new Map<string, CustomTag>();
    globalTags.forEach((t) => map.set(t.name.toLowerCase(), t));
    projectTags.forEach((t) => map.set(t.name.toLowerCase(), t));
    return Array.from(map.values());
  }, [globalTags, projectTags]);

  const filteredTags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allAvailableTags;
    return allAvailableTags.filter((t) => t.name.toLowerCase().includes(q));
  }, [allAvailableTags, searchQuery]);

  const hasExactMatch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return false;
    return allAvailableTags.some((t) => t.name.toLowerCase() === q);
  }, [allAvailableTags, searchQuery]);

  const handleCreateNewTag = (e: React.FormEvent) => {
    e.preventDefault();
    const name = searchQuery.trim();
    if (!name) return;

    onCreateProjectTag(name, newColor);

    if (saveToWorkspace) {
      saveGlobalTag({
        id: `tag-${Date.now()}`,
        name,
        color: newColor,
      });
    }

    setSearchQuery("");
    setIsCreatingNew(false);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger || (
          <Button type="button" variant="secondary" size="xs" className="gap-1.5">
            <Plus className="text-primary" />
            <span>Add tag</span>
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[280px] bg-surface-l5 border-border-strong p-2.5 flex flex-col gap-2.5 select-none text-left"
      >
        <InputGroup className="h-8 bg-surface-l3 border-border">
          <InputGroupAddon align="inline-start">
            <MagnifyingGlass className="text-muted-foreground" />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsCreatingNew(false);
            }}
            placeholder="Search or create tag..."
            className="text-[12px]"
            autoFocus
          />
        </InputGroup>

        <div className="max-h-[220px] overflow-y-auto flex flex-col gap-2 pr-0.5 text-[12px]">
          {globalCategories.map((cat) => {
            const catTags = filteredTags.filter((t) => t.categoryId === cat.id);
            if (catTags.length === 0) return null;

            return (
              <div key={cat.id} className="flex flex-col gap-1">
                <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider px-1">
                  {cat.name}
                </div>
                <div className="flex flex-col gap-0.5">
                  {catTags.map((tag) => {
                    const isSelected = labels.some((l) => l.toLowerCase() === tag.name.toLowerCase());
                    const style = getTagStyle(tag.color);

                    return (
                      <Button
                        key={tag.id}
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => onToggleLabel(tag.name)}
                        className="w-full justify-between px-2 h-7 text-foreground"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: style.color }}
                          />
                          <span className="font-medium truncate">{tag.name}</span>
                        </div>
                        {isSelected && <Check weight="bold" className="size-3.5 text-primary shrink-0" />}
                      </Button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {(() => {
            const uncategorized = filteredTags.filter((t) => !t.categoryId);
            if (uncategorized.length === 0) return null;

            return (
              <div className="flex flex-col gap-1">
                <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider px-1">
                  {globalCategories.length > 0 ? "General Tags" : "Workspace Tags"}
                </div>
                <div className="flex flex-col gap-0.5">
                  {uncategorized.map((tag) => {
                    const isSelected = labels.some((l) => l.toLowerCase() === tag.name.toLowerCase());
                    const style = getTagStyle(tag.color);

                    return (
                      <Button
                        key={tag.id}
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => onToggleLabel(tag.name)}
                        className="w-full justify-between px-2 h-7 text-foreground"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: style.color }}
                          />
                          <span className="font-medium truncate">{tag.name}</span>
                        </div>
                        {isSelected && <Check weight="bold" className="size-3.5 text-primary shrink-0" />}
                      </Button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {filteredTags.length === 0 && !searchQuery.trim() && (
            <div className="py-4 text-center text-[12px] text-muted-foreground">
              No tags in library yet. Type to create a new tag.
            </div>
          )}
        </div>

        {searchQuery.trim() && !hasExactMatch && !isCreatingNew && (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => setIsCreatingNew(true)}
            className="w-full justify-start text-primary"
          >
            <Plus />
            <span>Create &quot;{searchQuery.trim()}&quot; tag</span>
          </Button>
        )}

        {isCreatingNew && (
          <form
            onSubmit={handleCreateNewTag}
            className="p-2.5 bg-surface-l3 border border-border rounded-md flex flex-col gap-2.5 animate-in fade-in duration-100"
          >
            <div className="text-[11px] font-medium text-muted-foreground">
              Color for &quot;{searchQuery.trim()}&quot;
            </div>
            <ColorSwatchPicker selectedColor={newColor} onSelect={(col) => setNewColor(col)} />

            <label className="flex items-center gap-2 pt-1 text-[11px] text-muted-foreground cursor-pointer select-none">
              <Checkbox
                checked={saveToWorkspace}
                onCheckedChange={(checked) => setSaveToWorkspace(Boolean(checked))}
              />
              <span>Save to Workspace Tag Library</span>
            </label>

            <Button type="submit" size="xs" className="w-full">
              Add Tag
            </Button>
          </form>
        )}

        <Separator />

        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Stack className="size-3" />
            <span>Tag Library</span>
          </span>
          <Link
            href="/settings"
            onClick={() => setOpen(false)}
            className="text-primary hover:underline flex items-center gap-1 font-medium"
          >
            <GearSix className="size-3" />
            <span>Settings</span>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
