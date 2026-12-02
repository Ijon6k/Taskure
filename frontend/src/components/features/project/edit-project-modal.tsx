"use client";

import { useState, useEffect } from "react";
import { PushPin } from "@phosphor-icons/react";
import { useUpdateProject, useDeleteProject } from "@/lib/api";
import { EditableProject } from "@/store/use-ui-store";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { Field, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateFocusQueries } from "@/lib/api/queries/use-workspace";
import { ConfirmDeleteProjectModal } from "./confirm-delete-project-modal";
import { columnsService } from "@/lib/api/services/columns.service";

interface EditProjectModalProps {
  isOpen: boolean;
  project: EditableProject | null;
  onClose: () => void;
  onSuccess?: () => void;
}

const PROJECT_ACCENT_COLORS = [
  "#5e6ad2",
  "#7F9CF5",
  "#B794F6",
  "#27a644",
  "#F6AD8A",
  "#F6A5C0",
];

const STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Paused", value: "paused" },
  { label: "Completed", value: "completed" },
  { label: "Archived", value: "archived" },
];

export function EditProjectModal({ isOpen, project, onClose, onSuccess }: EditProjectModalProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#5e6ad2");
  const [status, setStatus] = useState("active");
  const [icon, setIcon] = useState("⚡");
  const [isPinned, setIsPinned] = useState(false);
  const [focusEnabled, setFocusEnabled] = useState(true);
  const [columnBehaviors, setColumnBehaviors] = useState<Record<string, "active" | "completed">>({});
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const updateProjectMutation = useUpdateProject();
  const deleteProjectMutation = useDeleteProject();
  const router = useRouter();

  useEffect(() => {
    if (project) {
      setName(project.name || "");
      setDescription(project.description || "");
      setColor(project.color || "#5e6ad2");
      setStatus(project.status || "active");
      setIcon(project.icon || "⚡");
      setIsPinned(project.is_pinned || false);
      setFocusEnabled(project.focus_enabled ?? true);
      const initialBehaviors: Record<string, "active" | "completed"> = {};
      (project.columns || []).forEach((col) => {
        initialBehaviors[col.id] = col.behavior || "active";
      });
      setColumnBehaviors(initialBehaviors);
    }
  }, [project]);

  if (!project) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const finalIsPinned = status === "completed" || status === "archived" ? false : isPinned;

    updateProjectMutation.mutate(
      {
        id: project.id,
        data: {
          name: name.trim(),
          description: description.trim(),
          color,
          status,
          icon,
          is_pinned: finalIsPinned,
          focus_enabled: focusEnabled,
        },
      },
      {
        onSuccess: async () => {
          const updatePromises = (project.columns || []).map((col) => {
            const newBehavior = columnBehaviors[col.id] || "active";
            if (newBehavior !== col.behavior) {
              return columnsService.updateColumn(col.id, { behavior: newBehavior });
            }
            return Promise.resolve();
          });
          await Promise.all(updatePromises);
          invalidateFocusQueries(queryClient);
          toast.success("Saved");
          if (onSuccess) onSuccess();
          onClose();
        },
        onError: (err) => {
          toast.error("Failed to update project: " + err.message);
        },
      }
    );
  };

  const handleDeleteConfirm = () => {
    deleteProjectMutation.mutate(project.id, {
      onSuccess: () => {
        toast.success("Project deleted!");
        setIsDeleteModalOpen(false);
        onClose();
        router.push("/projects");
      },
      onError: (err) => {
        toast.error("Failed to delete project: " + err.message);
      },
    });
  };

  const taskCount = (project.columns || []).reduce(
    (acc, col) => acc + (col.task_count ?? 0),
    0
  );

  return (
    <>
      <Dialog open={isOpen && !isDeleteModalOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-[500px] bg-surface-l5 border-border-strong">
          <DialogHeader>
            <div className="flex items-center gap-3 pr-6">
              <div
                className="size-9 rounded-md flex items-center justify-center text-[18px] shrink-0"
                style={{ backgroundColor: `${color}22` }}
              >
                {icon}
              </div>
              <div className="flex flex-col gap-0.5 text-left">
                <DialogTitle className="text-[17px]">Project settings</DialogTitle>
                <DialogDescription className="text-[12px]">
                  {project.name} · {taskCount} {taskCount === 1 ? "task" : "tasks"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5 pt-1">
            <Field>
              <FieldLabel className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
                Project Name
              </FieldLabel>
              <div className="flex items-center gap-2 bg-surface-l3 border border-border focus-within:border-ring/70 focus-within:ring-2 focus-within:ring-ring/30 rounded-md px-3 py-1 transition-colors">
                <input
                  type="text"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  maxLength={4}
                  className="w-7 text-center bg-transparent text-[17px] outline-none shrink-0"
                  title="Project icon / emoji"
                />
                <span className="w-px h-4 bg-border shrink-0" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Project name"
                  className="flex-1 bg-transparent text-[14px] font-medium text-foreground placeholder:text-muted-foreground outline-none py-1"
                />
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="edit-project-desc" className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
                Description
              </FieldLabel>
              <Textarea
                id="edit-project-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a brief summary or goal for this project..."
                className="bg-surface-l3 resize-none leading-relaxed"
              />
            </Field>

            <ColorSwatchPicker
              label="Accent Color"
              selectedColor={color}
              colors={PROJECT_ACCENT_COLORS}
              onSelect={(selectedHex) => setColor(selectedHex)}
            />

            <Field>
              <FieldLabel className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
                Status
              </FieldLabel>
              <ToggleGroup
                type="single"
                value={status}
                onValueChange={(val) => {
                  if (val) setStatus(val);
                }}
                className="w-full p-1 bg-surface-l3 border border-border rounded-md grid grid-cols-4 gap-1"
              >
                {STATUS_OPTIONS.map((st) => (
                  <ToggleGroupItem
                    key={st.value}
                    value={st.value}
                    size="sm"
                    className="text-[12px] font-medium capitalize data-[state=on]:bg-surface-l1 data-[state=on]:text-foreground data-[state=on]:border data-[state=on]:border-border"
                  >
                    {st.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>

            <div className="flex items-center justify-between gap-4 py-1">
              <div className="flex flex-col gap-0.5">
                <div className="text-[13px] font-medium text-foreground flex items-center gap-1.5">
                  <PushPin
                    weight={isPinned ? "fill" : "regular"}
                    className={isPinned ? "size-3.5 text-primary" : "size-3.5 text-muted-foreground"}
                  />
                  <span>Pin to top</span>
                </div>
                <div className="text-[12px] text-muted-foreground">
                  Show at the top of your sidebar and home dashboard.
                </div>
              </div>
              <Switch checked={isPinned} onCheckedChange={setIsPinned} size="sm" />
            </div>

            <DialogFooter className="pt-3 border-t border-border sm:justify-between items-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsDeleteModalOpen(true)}
                className="text-destructive hover:text-destructive hover:bg-destructive/10 px-2"
              >
                Delete project...
              </Button>

              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={updateProjectMutation.isPending || !name.trim()}
                >
                  {updateProjectMutation.isPending && <Spinner data-icon="inline-start" />}
                  <span>{updateProjectMutation.isPending ? "Saving..." : "Save changes"}</span>
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteProjectModal
        isOpen={isDeleteModalOpen}
        projectName={project.name}
        isPending={deleteProjectMutation.isPending}
        onConfirm={handleDeleteConfirm}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </>
  );
}
