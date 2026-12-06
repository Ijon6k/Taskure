"use client";

import { Trash, PencilSimple, Check, ArrowsLeftRight, X } from "@phosphor-icons/react";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { CollapsibleSection } from "@/components/ui/collapsible-section";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePickerPopover } from "@/components/ui/date-picker-popover";
import { TaskPriorityPicker } from "./task-priority-picker";
import { TaskSubtasksSection } from "./task-subtasks-section";
import { TaskLabelsSection } from "./task-labels-section";
import { TaskAttachmentsSection } from "./task-attachments-section";
import { useTaskDrawer } from "./hooks/use-task-drawer";
import { AutoResizeTextarea } from "@/components/ui/auto-resize-textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-is-mobile";

interface TaskDrawerProps {
  taskId: string | null;
  onClose: () => void;
}

/** Slide-over drawer for one task: edit fields, subtasks, attachments, labels and focus pickup. */
export function TaskDrawer({ taskId, onClose }: TaskDrawerProps) {
  const isMobile = useIsMobile();
  const {
    task,
    loading,
    isEditing,
    setIsEditing,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    editTitle,
    setEditTitle,
    editDescription,
    setEditDescription,
    editPriority,
    setEditPriority,
    editDueDate,
    taskTags,
    taskAttachments,
    handleAttachmentsChange,
    handleUploadAttachment,
    handleDeleteAttachment,
    columns,
    handleSaveEdit,
    handleColumnChange,
    handleDueDateChange,
    handleTagsChange,
    handleAddChecklist,
    handleToggleChecklist,
    handleDeleteChecklist,
    handleDeleteTask,
  } = useTaskDrawer({ taskId, onClose });

  return (
    <>
      <Sheet open={Boolean(taskId)} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          showCloseButton={false}
          aria-describedby={undefined}
          className={
            isMobile
              ? "h-[88dvh] w-full rounded-t-2xl border-t border-border bg-surface-l2 p-0 text-foreground flex flex-col gap-0 select-none"
              : "w-full sm:max-w-[540px] p-0 bg-surface-l2 border-l border-border text-foreground flex flex-col gap-0 select-none"
          }
        >
          <SheetTitle className="sr-only">
            {task ? task.title : "Task Details"}
          </SheetTitle>

          {isMobile && (
            <div className="flex justify-center pt-2.5 pb-1 shrink-0 bg-surface-l2 rounded-t-2xl">
              <div className="w-10 h-1 rounded-full bg-border-strong" />
            </div>
          )}

          {/* Header */}
          <div className="px-4 md:px-6 py-2.5 md:py-3 border-b border-border flex items-center justify-between bg-surface-l2 shrink-0">
            <span className="text-[11px] font-mono text-muted-foreground tracking-wider font-semibold">
              {task ? `TSK-${task.id.replace(/-/g, "").slice(0, 4).toUpperCase()}` : "TASK"}
            </span>
            <div className="flex items-center gap-1.5">
              {isEditing ? (
                <Button variant="default" size="sm" onClick={handleSaveEdit}>
                  <Check data-icon="inline-start" />
                  <span>Save</span>
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
                  <PencilSimple data-icon="inline-start" className="text-primary" />
                  <span>Edit Task</span>
                </Button>
              )}
              <IconButton
                icon={Trash}
                variant="danger"
                size="sm"
                title="Delete Task"
                onClick={() => setIsDeleteModalOpen(true)}
              />
              <IconButton
                icon={X}
                variant="ghost"
                size="sm"
                title="Close (Esc)"
                onClick={onClose}
              />
            </div>
          </div>

          {/* Body */}
          {loading || !task ? (
            <div className="p-6 flex flex-col gap-4">
              <Skeleton className="w-3/4 h-6" />
              <Skeleton className="w-full h-24" />
              <Skeleton className="w-1/2 h-4" />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-5 md:gap-6">
              {columns.length > 0 && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-l3 border border-border text-[14px]">
                  <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                    <ArrowsLeftRight className="size-4 text-primary" />
                    <span>Column:</span>
                  </span>
                  <Select value={task.column_id} onValueChange={handleColumnChange}>
                    <SelectTrigger className="w-[175px] h-8 text-[13px] bg-surface-l2">
                      <SelectValue placeholder="Select column" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {columns.map((col) => (
                          <SelectItem key={col.id} value={col.id}>
                            {col.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                {isEditing ? (
                  <Input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="h-auto text-lg md:text-xl font-medium bg-surface-l3 p-2.5"
                  />
                ) : (
                  <h1 className="text-lg md:text-xl font-medium text-foreground leading-snug">
                    {task.title}
                  </h1>
                )}
              </div>

              <TaskPriorityPicker
                priority={isEditing ? editPriority : task.priority}
                isEditing={isEditing}
                onChange={(p) => setEditPriority(p)}
              />

              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider">
                  Due Date
                </div>
                <DatePickerPopover
                  value={editDueDate}
                  onChange={handleDueDateChange}
                  placeholder="Set a due date..."
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider">
                  Description
                </div>
                {isEditing ? (
                  <AutoResizeTextarea
                    minRows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="What needs to happen?"
                    className="w-full bg-surface-l3 border border-border rounded-md p-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:border-ring/70 focus-visible:ring-2 focus-visible:ring-ring/30 transition-colors"
                  />
                ) : (
                  <div className="p-3 bg-surface-l3 border border-border rounded-md text-[14px] min-h-[80px] whitespace-pre-wrap leading-relaxed">
                    {task.description ? (
                      <span className="text-muted-foreground">{task.description}</span>
                    ) : (
                      <span className="text-muted-foreground/70 italic">No description provided.</span>
                    )}
                  </div>
                )}
              </div>

              <CollapsibleSection title="Tags" defaultOpen={true}>
                <TaskLabelsSection
                  labels={taskTags}
                  onChange={handleTagsChange}
                  projectId={task.project_id}
                />
              </CollapsibleSection>

              <CollapsibleSection title="Subtasks" defaultOpen={true}>
                <TaskSubtasksSection
                  checklistItems={task.checklist_items ?? []}
                  onToggleItem={handleToggleChecklist}
                  onDeleteItem={handleDeleteChecklist}
                  onAddItem={handleAddChecklist}
                />
              </CollapsibleSection>

              <CollapsibleSection title="Attachments" defaultOpen={true}>
                <TaskAttachmentsSection
                  attachments={taskAttachments}
                  onChange={(newAtts) => handleAttachmentsChange(newAtts)}
                  onUploadFile={handleUploadAttachment}
                  onDeleteFile={handleDeleteAttachment}
                />
              </CollapsibleSection>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Task"
        description={`Are you sure you want to delete "${task?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        isDanger={true}
        onConfirm={handleDeleteTask}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </>
  );
}
