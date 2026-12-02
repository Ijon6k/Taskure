"use client";

import { useState, useEffect } from "react";
import { Plus, Trash, Tag as TagIcon, FileCode, Stack } from "@phosphor-icons/react";
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TagCategory,
  CustomTag,
  getGlobalCategories,
  saveGlobalCategory,
  deleteGlobalCategory,
  getGlobalTags,
  saveGlobalTag,
  deleteGlobalTag,
  getTagStyle,
} from "@/lib/tags";
import { toast } from "sonner";

interface GlobalTagsManagerProps {
  onOpenJsonModal: () => void;
}

export function GlobalTagsManager({ onOpenJsonModal }: GlobalTagsManagerProps) {
  const [categories, setCategories] = useState<TagCategory[]>([]);
  const [tags, setTags] = useState<CustomTag[]>([]);

  const [newCatName, setNewCatName] = useState("");
  const [isAddingCat, setIsAddingCat] = useState(false);

  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#8A8F98");
  const [newTagCatId, setNewTagCatId] = useState<string>("");
  const [isAddingTag, setIsAddingTag] = useState(false);

  const refreshTagsData = () => {
    setCategories(getGlobalCategories());
    setTags(getGlobalTags());
  };

  useEffect(() => {
    refreshTagsData();
  }, []);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCatName.trim();
    if (!name) return;

    saveGlobalCategory({ id: `cat-${Date.now()}`, name });
    setNewCatName("");
    setIsAddingCat(false);
    refreshTagsData();
    toast.success(`Category "${name}" created!`);
  };

  const handleDeleteCategory = (catId: string, name: string) => {
    deleteGlobalCategory(catId);
    refreshTagsData();
    toast.success(`Category "${name}" deleted.`);
  };

  const handleCreateTag = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newTagName.trim();
    if (!name) return;

    const newTag: CustomTag = {
      id: `tag-${Date.now()}`,
      name,
      color: newTagColor || "#8A8F98",
      ...(newTagCatId ? { categoryId: newTagCatId } : {}),
    };

    saveGlobalTag(newTag);
    setNewTagName("");
    setNewTagColor("#8A8F98");
    setIsAddingTag(false);
    refreshTagsData();
    toast.success(`Tag "${name}" created!`);
  };

  const handleDeleteTag = (tagId: string, name: string) => {
    deleteGlobalTag(tagId);
    refreshTagsData();
    toast.success(`Tag "${name}" deleted.`);
  };

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-[15px]">Tags &amp; Categories Library</CardTitle>
            <CardDescription>
              Manage reusable categories and tags across all workspace projects.
            </CardDescription>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={onOpenJsonModal}>
            <FileCode data-icon="inline-start" />
            <span>Import / Export Specs</span>
          </Button>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {/* Categories Block */}
          <div className="p-4 rounded-lg border border-border bg-surface-l2 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-mono font-medium text-foreground uppercase tracking-wider flex items-center gap-2">
                <Stack className="size-3.5 text-primary" />
                <span>Categories ({categories.length})</span>
              </span>
              <Button type="button" variant="ghost" size="xs" onClick={() => setIsAddingCat(!isAddingCat)}>
                <Plus data-icon="inline-start" />
                <span>Add Category</span>
              </Button>
            </div>

            {isAddingCat && (
              <form onSubmit={handleCreateCategory} className="flex items-center gap-2">
                <Input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category name (e.g. Activity Type, Urgency)..."
                  autoFocus
                />
                <Button type="submit" size="sm" disabled={!newCatName.trim()}>
                  Save Category
                </Button>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <Badge key={cat.id} variant="secondary" className="px-2.5 py-1 text-[12.5px] gap-2">
                  <span>{cat.name}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id, cat.name)}
                    className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                    title="Delete category"
                  >
                    <Trash className="size-3" />
                  </button>
                </Badge>
              ))}

              {categories.length === 0 && !isAddingCat && (
                <p className="text-[13px] text-muted-foreground italic">
                  No categories created yet. Categories group tags in the Task Drawer.
                </p>
              )}
            </div>
          </div>

          {/* Workspace Tags Block */}
          <div className="p-4 rounded-lg border border-border bg-surface-l2 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-mono font-medium text-foreground uppercase tracking-wider flex items-center gap-2">
                <TagIcon className="size-3.5 text-primary" />
                <span>Workspace Tags ({tags.length})</span>
              </span>
              <Button type="button" variant="ghost" size="xs" onClick={() => setIsAddingTag(!isAddingTag)}>
                <Plus data-icon="inline-start" />
                <span>Add Workspace Tag</span>
              </Button>
            </div>

            {isAddingTag && (
              <form
                onSubmit={handleCreateTag}
                className="p-3.5 rounded-lg border border-border bg-surface-l3 flex flex-col gap-3"
              >
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <Input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="Tag name (e.g. Bug, Feature, Urgent)..."
                    className="flex-1"
                    autoFocus
                  />

                  <Select
                    value={newTagCatId || "none"}
                    onValueChange={(val) => setNewTagCatId(val === "none" ? "" : val)}
                  >
                    <SelectTrigger className="w-full sm:w-[160px]">
                      <SelectValue placeholder="No Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="none">No Category</SelectItem>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <Button type="submit" size="sm" disabled={!newTagName.trim()}>
                    Add Tag
                  </Button>
                </div>

                <ColorSwatchPicker
                  selectedColor={newTagColor}
                  onSelect={(col) => setNewTagColor(col)}
                  label="Select Tag Color"
                />
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {tags.map((t) => {
                const style = getTagStyle(t.color);
                const cat = categories.find((c) => c.id === t.categoryId);
                return (
                  <div
                    key={t.id}
                    className="px-2.5 py-1 rounded-full text-[12.5px] font-medium inline-flex items-center gap-2"
                    style={{
                      backgroundColor: style.bgSubtle,
                      color: style.color,
                    }}
                  >
                    <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: style.color }} />
                    <span>
                      {t.name} {cat ? `(${cat.name})` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteTag(t.id, t.name)}
                      className="hover:opacity-75 transition-opacity cursor-pointer"
                      title="Delete global tag"
                    >
                      <Trash className="size-3" />
                    </button>
                  </div>
                );
              })}

              {tags.length === 0 && !isAddingTag && (
                <p className="text-[13px] text-muted-foreground italic">
                  No global tag templates configured. Tags will default to neutral gray.
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
