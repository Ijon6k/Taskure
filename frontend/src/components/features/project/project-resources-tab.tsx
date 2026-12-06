"use client";

import { useState } from "react";
import { FolderOpen, LinkSimple, X, Image as ImageIcon } from "@phosphor-icons/react";
import { ProjectData, projectsService } from "@/lib/api";
import { toast } from "sonner";
import { PageContainer } from "@/components/ui/page-container";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { useUIStore } from "@/store/use-ui-store";
import { useProjectAssets } from "./resources/hooks/use-project-assets";
import { AssetToolbar } from "./resources/components/asset-toolbar";
import { AssetGroupSection } from "./resources/components/asset-group-section";
import { AssetLightboxModal } from "./resources/components/asset-lightbox-modal";
import { AssetEditModal } from "./resources/components/asset-edit-modal";
import { UploadQueueCard } from "./resources/components/upload-queue-card";
import { DeleteConfirmDialog } from "./resources/components/delete-confirm-dialog";
import { AiContextManager } from "./resources/components/ai-context-manager";
import { ProjectAsset } from "./resources/types";

interface ProjectResourcesTabProps {
  project: ProjectData | null;
  onRefreshProject?: (() => void) | undefined;
  onOpenTask?: ((taskId: string) => void) | undefined;
}

export function ProjectResourcesTab({
  project,
  onRefreshProject,
  onOpenTask,
}: ProjectResourcesTabProps) {
  const { setSelectedTaskId } = useUIStore();
  const [isDownloadingArchive, setIsDownloadingArchive] = useState(false);

  const {
    searchQuery,
    setSearchQuery,
    groupBy,
    setGroupBy,
    allAssets,
    assetGroups,
    isUploading,
    uploadQueue,
    dismissQueueItem,
    isSelecting,
    selectedIds,
    previewAsset,
    setPreviewAsset,
    toggleSelectionMode,
    toggleSelect,
    selectAll,
    clearSelection,
    addLinkAsset,
    uploadFiles,
    editAsset,
    deleteAsset,
    bulkDeleteAssets,
  } = useProjectAssets(project?.id || "", onRefreshProject);

  // Modals & Panels State
  const [showAddLink, setShowAddLink] = useState(false);
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newLinkTitle, setNewLinkTitle] = useState("");
  const [activeTab, setActiveTab] = useState<"explorer" | "docs">("explorer");

  // Edit Target State
  const [editingAsset, setEditingAsset] = useState<ProjectAsset | null>(null);

  // Delete Target Confirmation State
  const [deleteTarget, setDeleteTarget] = useState<
    { mode: "single"; item: ProjectAsset } | { mode: "bulk"; items: ProjectAsset[] } | null
  >(null);

  const handleAddLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLinkUrl.trim()) return;
    await addLinkAsset(newLinkUrl, newLinkTitle);
    setNewLinkUrl("");
    setNewLinkTitle("");
    setShowAddLink(false);
  };

  const handleRequestDeleteSingle = (id: string) => {
    const asset = allAssets.find((a) => a.id === id);
    if (asset) {
      setDeleteTarget({ mode: "single", item: asset });
    }
  };

  const handleRequestDeleteBulk = () => {
    if (selectedIds.size === 0) return;
    const items = Array.from(selectedIds)
      .map((id) => allAssets.find((a) => a.id === id))
      .filter((a): a is ProjectAsset => Boolean(a));
    if (items.length === 0) return;
    setDeleteTarget({ mode: "bulk", items });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.mode === "single") {
      await deleteAsset(deleteTarget.item);
    } else {
      await bulkDeleteAssets(deleteTarget.items);
    }
    setDeleteTarget(null);
  };

  const handleSaveEdit = async (id: string, newTitle: string, newUrl?: string) => {
    await editAsset(id, newTitle, newUrl);
  };

  const handleOpenTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    onOpenTask?.(taskId);
  };

  return (
    <div className="flex-1 overflow-y-auto font-sans flex flex-col items-center text-theme-primary">
      <PageContainer variant="wide" className="space-y-8!">
        {/* Workspace Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-brand-accent-subtle flex items-center justify-center">
                <FolderOpen className="w-4 h-4 text-brand-accent" />
              </div>
              <h1 className="text-xl font-semibold text-theme-primary tracking-tight">
                Assets
              </h1>
            </div>
            <p className="text-[13px] text-theme-tertiary">
              Files, task attachments, and links for this project.
            </p>
          </div>

          {/* Navigation Tabs */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "explorer" | "docs")}>
            <TabsList>
              <TabsTrigger value="explorer">
                All Assets ({allAssets.length})
              </TabsTrigger>
              <TabsTrigger value="docs">
                Documentation
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {activeTab === "explorer" ? (
          <>
            {/* Swappable Toolbar */}
            <AssetToolbar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              groupBy={groupBy}
              onGroupByChange={setGroupBy}
              isUploading={isUploading}
              onUploadFiles={uploadFiles}
              onToggleAddLink={() => setShowAddLink(!showAddLink)}
              isSelecting={isSelecting}
              selectedCount={selectedIds.size}
              onToggleSelecting={toggleSelectionMode}
              onSelectAll={selectAll}
              onClearSelection={clearSelection}
              onRequestDeleteSelected={handleRequestDeleteBulk}
              hasDownloadableAssets={allAssets.some((a) => a.kind !== "link")}
              isDownloadingArchive={isDownloadingArchive}
              onDownloadArchive={async () => {
                if (!project) return;
                setIsDownloadingArchive(true);
                try {
                  await projectsService.downloadProjectResourcesZip(project.id);
                  toast.success("Downloaded resources archive (.zip)");
                } catch (err) {
                  toast.error((err as Error).message || "Failed to download archive");
                } finally {
                  setIsDownloadingArchive(false);
                }
              }}
            />

            {/* Inline Add Link Form */}
            {showAddLink && (
              <Card className="p-4 bg-surface-l3 border-theme-subtle animate-in fade-in duration-150">
                <form onSubmit={handleAddLinkSubmit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-theme-primary flex items-center gap-1.5">
                      <LinkSimple className="w-4 h-4 text-brand-accent" />
                      Add Asset Link Reference
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => setShowAddLink(false)}
                      aria-label="Close add link form"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      type="text"
                      value={newLinkTitle}
                      onChange={(e) => setNewLinkTitle(e.target.value)}
                      placeholder="Title (e.g. Design Specs / Figma)"
                    />
                    <Input
                      type="text"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="https://figma.com/file/... or https://github.com/..."
                      className="font-mono"
                      required
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAddLink(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!newLinkUrl.trim()}
                    >
                      Save Asset
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {/* Active Live Upload Queue Section */}
            {uploadQueue.length > 0 && (
              <div className="space-y-2 pt-1 animate-in fade-in duration-150">
                <h4 className="text-[12px] font-semibold uppercase tracking-wider text-theme-tertiary flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-brand-accent animate-pulse" />
                  <span>Uploading Files ({uploadQueue.length})</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                  {uploadQueue.map((queueItem) => (
                    <UploadQueueCard
                      key={queueItem.id}
                      item={queueItem}
                      onDismiss={dismissQueueItem}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Asset Groups Listing */}
            {assetGroups.length === 0 && uploadQueue.length === 0 ? (
              <Empty className="border border-dashed border-theme-subtle bg-surface-l1/40">
                <EmptyHeader>
                  <EmptyMedia variant="icon" className="bg-surface-l3 text-theme-tertiary">
                    <FolderOpen className="w-5 h-5" />
                  </EmptyMedia>
                  <EmptyTitle className="text-sm font-medium text-theme-primary">
                    No assets yet
                  </EmptyTitle>
                  <EmptyDescription className="text-xs text-theme-tertiary">
                    Upload files, attach images to tasks, or add a link.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="space-y-8">
                {assetGroups.map((group) => (
                  <AssetGroupSection
                    key={group.id}
                    group={group}
                    onPreview={setPreviewAsset}
                    onEdit={setEditingAsset}
                    onDelete={handleRequestDeleteSingle}
                    onOpenTask={handleOpenTask}
                    isSelecting={isSelecting}
                    selectedIds={selectedIds}
                    onToggleSelect={toggleSelect}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <AiContextManager projectId={project?.id || ""} contexts={project?.contexts} />
        )}
      </PageContainer>

      {/* Lightbox Inspection Modal */}
      <AssetLightboxModal asset={previewAsset} onClose={() => setPreviewAsset(null)} />

      {/* Asset Edit Modal */}
      <AssetEditModal
        asset={editingAsset}
        isOpen={Boolean(editingAsset)}
        onSave={handleSaveEdit}
        onClose={() => setEditingAsset(null)}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        isOpen={Boolean(deleteTarget)}
        count={deleteTarget?.mode === "bulk" ? deleteTarget.items.length : 1}
        itemTitle={deleteTarget?.mode === "single" ? deleteTarget.item.title : undefined}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
