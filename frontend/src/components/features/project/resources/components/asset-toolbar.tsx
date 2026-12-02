"use client";

import { useRef } from "react";
import {
  UploadSimple,
  Plus,
  CheckSquare,
  Trash,
  Stack,
  Clipboard,
  DownloadSimple,
} from "@phosphor-icons/react";
import { GroupByOption } from "../types";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface AssetToolbarProps {
  // Browsing state
  searchQuery: string;
  onSearchChange: (query: string) => void;
  groupBy: GroupByOption;
  onGroupByChange: (mode: GroupByOption) => void;
  isUploading: boolean;
  onUploadFiles: (fileList: FileList) => void;
  onToggleAddLink: () => void;

  // Selection state
  isSelecting: boolean;
  selectedCount: number;
  onToggleSelecting: () => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onRequestDeleteSelected: () => void;
  onDownloadArchive?: (() => void) | undefined;
  isDownloadingArchive?: boolean | undefined;
  hasDownloadableAssets?: boolean | undefined;
}

export function AssetToolbar({
  searchQuery,
  onSearchChange,
  groupBy,
  onGroupByChange,
  isUploading,
  onUploadFiles,
  onToggleAddLink,
  isSelecting,
  selectedCount,
  onToggleSelecting,
  onSelectAll,
  onClearSelection,
  onRequestDeleteSelected,
  onDownloadArchive,
  isDownloadingArchive = false,
  hasDownloadableAssets = false,
}: AssetToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // 1. SLEEK SELECTION ACTION BAR (Apple Photos / Linear Style)
  if (isSelecting) {
    return (
      <div className="w-full py-2 px-4 bg-surface-l2 border border-theme-subtle rounded-md flex items-center justify-between gap-4 animate-in fade-in duration-150 shadow-xs select-none">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold text-theme-primary tracking-tight">
            {selectedCount} Selected
          </span>

          <div className="flex items-center gap-1.5 border-l border-theme-subtle pl-3">
            <Button type="button" variant="outline" size="xs" onClick={onSelectAll}>
              Select All
            </Button>
            <Button type="button" variant="ghost" size="xs" onClick={onClearSelection}>
              Deselect
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onRequestDeleteSelected}
            disabled={selectedCount === 0}
          >
            <Trash className="w-3.5 h-3.5" />
            <span>Delete Selected ({selectedCount})</span>
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={onToggleSelecting}>
            <span>Done</span>
          </Button>
        </div>
      </div>
    );
  }

  // 2. NORMAL BROWSING STATE TOOLBAR (Low-chroma borderless aesthetic)
  return (
    <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-theme-subtle pb-3.5 select-none">
      {/* Left: Search & Group By */}
      <div className="flex items-center gap-3">
        <SearchInput
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Search assets..."
          className="w-48 sm:w-60"
        />

        {/* Group By Selector */}
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={groupBy}
          onValueChange={(val) => {
            if (val === "source" || val === "kind") onGroupByChange(val);
          }}
        >
          <ToggleGroupItem value="source" title="Group by Source / Ownership">
            <Stack className="w-3.5 h-3.5 text-brand-accent" />
            <span>By Source</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="kind" title="Group by Asset Type">
            <span>By Type</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {/* Right: Low-chroma Actions & Clipboard Hint */}
      <div className="flex items-center gap-2 flex-wrap">
        <div
          className="hidden md:flex items-center gap-1 px-2 py-1 bg-surface-l1 border border-theme-subtle rounded-md text-[11px] text-theme-tertiary"
          title="You can press Ctrl+V or Cmd+V anywhere on this tab to paste images directly from your clipboard"
        >
          <Clipboard className="w-3 h-3 text-brand-accent" />
          <span>Paste Image</span>
          <kbd className="px-1 py-0.2 bg-surface-l3 rounded border border-theme-subtle font-mono text-[10px]">
            Ctrl+V
          </kbd>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileInput}
          multiple
          className="hidden"
        />

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
        >
          <UploadSimple className="w-3.5 h-3.5 text-brand-accent" />
          <span>{isUploading ? "Uploading..." : "Upload File"}</span>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onToggleAddLink}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Link</span>
        </Button>

        {onDownloadArchive && hasDownloadableAssets && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onDownloadArchive}
            disabled={isDownloadingArchive}
            title="Download all uploaded project resources & attachments as ZIP"
          >
            <DownloadSimple className="w-3.5 h-3.5" />
            <span>{isDownloadingArchive ? "Archiving..." : "Download ZIP"}</span>
          </Button>
        )}

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onToggleSelecting}
        >
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Select</span>
        </Button>
      </div>
    </div>
  );
}
