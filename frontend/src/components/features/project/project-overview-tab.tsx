"use client";

import { useState, useMemo, useEffect } from "react";
import {
  PencilSimple,
  CheckCircle,
  SquaresFour,
  Plus,
  Check,
  X,
  Image as ImageIcon,
} from "@phosphor-icons/react";
import { Separator } from "@/components/ui/separator";
import { api, ProjectData, TaskData, ResourceLinkItem } from "@/lib/api";
import { computeTaskStats } from "@/lib/helpers";
import { ColumnDistributionBar } from "@/components/ui/column-distribution-bar";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { DueDateText } from "@/components/ui/due-date-text";
import { Button } from "@/components/ui/button";
import { sortBy } from "es-toolkit";
import { toast } from "sonner";
import { useUIStore } from "@/store/use-ui-store";
import { PageContainer } from "@/components/ui/page-container";
import { ProjectMetaSection } from "./overview/project-meta-section";
import { ProjectResourcesSection } from "./overview/project-resources-section";
import { ProjectBanner } from "./overview/project-banner";

interface ProjectOverviewTabProps {
  project: ProjectData | null;
  onRefreshProject?: () => void;
  onSwitchTab?: (tab: "board" | "resources") => void;
  onOpenTask?: (taskId: string) => void;
}

export function ProjectOverviewTab({
  project,
  onRefreshProject,
  onSwitchTab,
  onOpenTask,
}: ProjectOverviewTabProps) {
  const { setSelectedTaskId } = useUIStore();
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [isBannerPickerOpen, setIsBannerPickerOpen] = useState(false);
  const settings = project?.settings ?? {};

  const handleOpenTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    onOpenTask?.(taskId);
  };

  const defaultResources: ResourceLinkItem[] = settings.resources ?? [];

  // Editable Form States
  const [name, setName] = useState(project?.name || "");
  const [description, setDescription] = useState(project?.description || "");
  const [status, setStatus] = useState(project?.status || "active");
  const [targetGoal, setTargetGoal] = useState(settings.target_goal ?? "");
  const [targetDate, setTargetDate] = useState(settings.target_date ?? "");
  const [tagsInput, setTagsInput] = useState<string>((settings.tags ?? []).join(", "));
  const [resources, setResources] = useState<ResourceLinkItem[]>(defaultResources);
  const [newResTitle, setNewResTitle] = useState("");
  const [newResUrl, setNewResUrl] = useState("");
  const [strategyNotes, setStrategyNotes] = useState(settings.strategy_notes ?? "");
  const [saving, setSaving] = useState(false);

  // Sync state when project data loads
  const settingsJson = JSON.stringify(project?.settings || {});
  const projectVersion = `${project?.id}-${project?.name}-${project?.updated_at}-${settingsJson}`;

  useEffect(() => {
    if (!isEditingInline && project) {
      setName(project.name || "");
      setDescription(project.description || "");
      setStatus(project.status || "active");
      const st = project.settings ?? {};
      setTargetGoal(st.target_goal ?? "");
      setTargetDate(st.target_date ?? "");
      setTagsInput((st.tags ?? []).join(", "));
      setResources(st.resources ?? []);
      setStrategyNotes(st.strategy_notes ?? "");
    }
  }, [projectVersion, isEditingInline]);

  const stats = useMemo(() => {
    return computeTaskStats(project?.columns || []);
  }, [project?.columns]);

  const priorityOrder: Record<string, number> = useMemo(
    () => ({ urgent: 1, high: 2, medium: 3, low: 4 }),
    []
  );

  const completedColumnIds = useMemo(() => {
    const set = new Set<string>();
    (project?.columns || []).forEach((c) => {
      if (c.behavior === "completed") {
        set.add(c.id);
      }
    });
    return set;
  }, [project?.columns]);

  const { focusTask, upcomingTasks, completedTasks } = useMemo(() => {
    const isCompletedTask = (t: TaskData) =>
      completedColumnIds.has(t.column_id) || t.status === "done" || Boolean((t as TaskData & { is_completed?: boolean }).is_completed);

    const activeTasks = stats.allTasks.filter((t) => !isCompletedTask(t));

    const sorted = sortBy(activeTasks, [(t) => priorityOrder[t.priority || "medium"] || 3]);

    return {
      focusTask: sorted[0] || null,
      upcomingTasks: sortBy(
        activeTasks.filter((t) => Boolean(t.due_date)),
        [(t) => new Date(t.due_date!).getTime()]
      ).slice(0, 5),
      completedTasks: stats.allTasks.filter(isCompletedTask).slice(0, 5),
    };
  }, [stats.allTasks, completedColumnIds, priorityOrder]);

  if (!project) return null;

  const handleStartEdit = () => {
    setName(project.name || "");
    setDescription(project.description || "");
    setStatus(project.status || "active");
    setTargetGoal(settings.target_goal ?? "");
    setTargetDate(settings.target_date ?? "");
    setTagsInput((settings.tags ?? []).join(", "));
    setResources(settings.resources ?? []);
    setStrategyNotes(settings.strategy_notes ?? "");
    setIsEditingInline(true);
  };

  const persistResources = async (next: ResourceLinkItem[]) => {
    if (!project) return false;
    try {
      await api.updateProject(project.id, { resources: next });
      setResources(next);
      if (onRefreshProject) onRefreshProject();
      return true;
    } catch (err) {
      toast.error("Failed to save resources: " + (err as Error).message);
      return false;
    }
  };

  const handleAddResource = async () => {
    if (!newResTitle.trim() || !newResUrl.trim()) return;
    const item: ResourceLinkItem = {
      id: `res-${Date.now()}`,
      title: newResTitle.trim(),
      url: newResUrl.trim(),
      created_at: new Date().toISOString(),
    };
    if (await persistResources([...(settings.resources ?? []), item])) {
      setNewResTitle("");
      setNewResUrl("");
      toast.success("Link added to Overview");
    }
  };

  const handleRemoveResource = async (id: string) => {
    const next = (settings.resources ?? []).filter((r) => r.id !== id);
    if (await persistResources(next)) {
      toast.success("Resource removed");
    }
  };

  const handleUpdateResource = async (id: string, title: string, url?: string) => {
    const next = (settings.resources ?? []).map((r) =>
      r.id === id ? { ...r, title: title.trim() || r.title, url: url?.trim() || r.url } : r
    );
    if (await persistResources(next)) {
      toast.success("Resource updated");
    }
  };

  const handleSaveInline = async () => {
    setSaving(true);
    try {
      const parsedTags = tagsInput
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      await api.updateProject(project.id, {
        name: name.trim(),
        description: description.trim(),
        status,
        target_goal: targetGoal.trim(),
        target_date: targetDate,
        tags: parsedTags,
        resources: resources,
        strategy_notes: strategyNotes.trim(),
      });

      toast.success("Overview updated successfully!");
      setIsEditingInline(false);
      if (onRefreshProject) onRefreshProject();
    } catch (e) {
      toast.error("Failed to save overview: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const parsedTagsList = tagsInput
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  return (
    <div className="flex-1 overflow-y-auto text-theme-primary font-sans flex flex-col items-center">
      <ProjectBanner
        projectId={project.id}
        bannerUrl={settings.banner_url}
        isPickerOpen={isBannerPickerOpen}
        onOpenPicker={() => setIsBannerPickerOpen(true)}
        onClosePicker={() => setIsBannerPickerOpen(false)}
        onUpdated={() => {
          if (onRefreshProject) onRefreshProject();
        }}
      />

      <PageContainer variant="wide" className="!space-y-8">
        {/* Header & Edit Action Toggle */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-theme-tertiary">
            Project Overview
          </span>

          {isEditingInline ? (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditingInline(false)}
              >
                <X data-icon="inline-start" />
                <span>Cancel</span>
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={handleSaveInline}
                disabled={saving}
              >
                <Check data-icon="inline-start" />
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {!settings.banner_url && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsBannerPickerOpen(true)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <ImageIcon data-icon="inline-start" />
                  <span>Add cover</span>
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleStartEdit}
              >
                <PencilSimple data-icon="inline-start" className="text-primary" />
                <span>Edit</span>
              </Button>
            </div>
          )}
        </div>

        {/* 1. Project Title & Meta Section */}
        <ProjectMetaSection
          project={project}
          isEditingInline={isEditingInline}
          name={name}
          setName={setName}
          description={description}
          setDescription={setDescription}
          targetGoal={targetGoal}
          setTargetGoal={setTargetGoal}
          status={status}
          setStatus={setStatus}
          targetDate={targetDate}
          setTargetDate={setTargetDate}
          tagsInput={tagsInput}
          setTagsInput={setTagsInput}
          parsedTagsList={parsedTagsList}
        />

        <Separator />

        {/* 2. Today's Focus — Primary Active Visual Anchor */}
        <div className="space-y-1.5">
          <h2 className="section-title">Today&apos;s Focus</h2>
          <div
            onClick={() => focusTask && handleOpenTask(focusTask.id)}
            className="interactive-row px-3.5 py-2.5 flex items-center justify-between cursor-pointer"
          >
            {focusTask ? (
              <>
                <span className="text-[15px] font-medium text-theme-primary truncate pr-3 tracking-tight">
                  {focusTask.title}
                </span>
                <PriorityBadge priority={focusTask.priority} showLabel />
              </>
            ) : (
              <span className="text-[13px] text-theme-tertiary">
                All tasks completed or no active tasks available.
              </span>
            )}
          </div>
        </div>

        <Separator />

        {/* 3. Progress Distribution Bar */}
        <ColumnDistributionBar
          columnStats={stats.columnStats}
          totalTasks={stats.allTasks.length}
        />

        <Separator />

        {/* 4. Upcoming Deadlines & Recently Completed */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
          <div className="space-y-1.5">
            <h3 className="section-title">Upcoming Deadlines</h3>
            {upcomingTasks.length === 0 ? (
              <p className="text-[13px] text-theme-tertiary py-0.5">
                No upcoming deadlines set.
              </p>
            ) : (
              <div className="space-y-0.5">
                {upcomingTasks.map((item: TaskData) => (
                  <div
                    key={item.id}
                    onClick={() => handleOpenTask(item.id)}
                    className="subtle-row"
                  >
                    <span className="text-[14px] font-medium text-theme-primary truncate flex-1">
                      {item.title}
                    </span>
                    <DueDateText dateStr={item.due_date} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="section-title">Recently Completed</h3>
            {completedTasks.length === 0 ? (
              <p className="text-[13px] text-theme-tertiary py-0.5">
                No completed tasks yet.
              </p>
            ) : (
              <div className="space-y-0.5">
                {completedTasks.map((item: TaskData) => (
                  <div
                    key={item.id}
                    onClick={() => handleOpenTask(item.id)}
                    className="subtle-row"
                  >
                    <CheckCircle className="size-3.5 text-semantic-success shrink-0" />
                    <span className="text-[14px] font-normal text-theme-secondary truncate">
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <Separator />

        {/* 5. Resources & Links */}
        <div className="space-y-1.5">
          <ProjectResourcesSection
            projectId={project.id}
            isEditingInline={isEditingInline}
            resources={isEditingInline ? resources : (settings.resources ?? [])}
            newResTitle={newResTitle}
            setNewResTitle={setNewResTitle}
            newResUrl={newResUrl}
            setNewResUrl={setNewResUrl}
            handleAddResource={handleAddResource}
            handleRemoveResource={handleRemoveResource}
            strategyNotes={strategyNotes}
            setStrategyNotes={setStrategyNotes}
            onOpenResourcesTab={() => onSwitchTab && onSwitchTab("resources")}
            onAddPhotoResource={(newItems) => setResources([...newItems, ...resources])}
            onUpdateResource={handleUpdateResource}
          />
        </div>

        <Separator />

        {/* 6. Quick Actions */}
        <div className="flex flex-col gap-2">
          <h3 className="section-title">Quick Actions</h3>
          <div className="flex gap-2 flex-wrap">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onSwitchTab && onSwitchTab("board")}
            >
              <SquaresFour data-icon="inline-start" />
              <span>Open board</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onSwitchTab && onSwitchTab("board")}
            >
              <Plus data-icon="inline-start" />
              <span>Add task</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleStartEdit}
            >
              <PencilSimple data-icon="inline-start" />
              <span>Edit details</span>
            </Button>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
