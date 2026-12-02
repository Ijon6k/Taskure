"use client";

import { LinkSimple, FileText, GitBranch, ArrowSquareOut, Trash, PencilSimple, CheckSquare } from "@phosphor-icons/react";
import { ProjectAsset } from "../types";
import { getSafeHref } from "@/lib/utils";
import { ThumbnailImage } from "@/components/ui/thumbnail-image";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

interface AssetListRowProps {
  asset: ProjectAsset;
  onPreview?: ((asset: ProjectAsset) => void) | undefined;
  onEdit?: ((asset: ProjectAsset) => void) | undefined;
  onDelete?: ((id: string) => void) | undefined;
  onOpenTask?: ((taskId: string) => void) | undefined;
  isSelecting?: boolean | undefined;
  isSelected?: boolean | undefined;
  onToggleSelect?: ((id: string) => void) | undefined;
}

export function AssetListRow({
  asset,
  onPreview,
  onEdit,
  onDelete,
  onOpenTask,
  isSelecting = false,
  isSelected = false,
  onToggleSelect,
}: AssetListRowProps) {
  const isImg = asset.kind === "image";
  const taskTitleShort = asset.source.label.replace(/^Task:\s*/i, "Task • ");

  return (
    <div
      onClick={() => {
        if (isSelecting && onToggleSelect) {
          onToggleSelect(asset.id);
        }
      }}
      className={`group flex items-center justify-between py-2 px-3 rounded-md transition-colors select-none ${
        isSelected
          ? "bg-brand-accent-subtle"
          : "hover:bg-surface-hover"
      } ${isSelecting ? "cursor-pointer" : ""}`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Checkbox in Selection Mode */}
        {isSelecting ? (
          <div onClick={(e) => e.stopPropagation()} className="shrink-0 flex items-center">
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect && onToggleSelect(asset.id)}
              aria-label={`Select ${asset.title}`}
            />
          </div>
        ) : null}

        {/* Kind Icon / Small Thumbnail */}
        {isImg && asset.url ? (
          <div
            onClick={(e) => {
              if (!isSelecting && onPreview) {
                e.stopPropagation();
                onPreview(asset);
              }
            }}
            className="w-7 h-7 rounded-md bg-surface-l0 overflow-hidden shrink-0 cursor-pointer border border-theme-subtle relative"
          >
            <ThumbnailImage
              src={asset.url}
              alt={asset.title}
              width={100}
              loading="lazy"
              expectsVariants={Boolean(asset.previewUrl)}
              className="absolute inset-0"
              imgClassName="w-full h-full object-cover"
            />
          </div>
        ) : (
          getAssetIcon(asset)
        )}

        {/* Title & Quiet Source Metadata (Aligned Icon & Text) */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className="font-medium truncate text-[13.5px] text-theme-primary cursor-pointer hover:text-brand-accent transition-colors"
            onClick={(e) => {
              if (!isSelecting) {
                e.stopPropagation();
                if (isImg && onPreview) {
                  onPreview(asset);
                } else if (asset.url) {
                  window.open(getSafeHref(asset.url, { allowDataImage: true }), "_blank", "noopener,noreferrer");
                }
              }
            }}
          >
            {asset.title}
          </span>

          {/* Clickable Source Subtext */}
          {asset.source.kind === "task" ? (
            <span
              onClick={(e) => {
                if (asset.source.taskId && onOpenTask) {
                  e.stopPropagation();
                  onOpenTask(asset.source.taskId);
                }
              }}
              className="text-[12px] text-theme-tertiary font-normal shrink-0 hidden sm:flex items-center gap-1 hover:text-brand-accent transition-colors cursor-pointer"
              title={`Open ${asset.source.label}`}
            >
              <CheckSquare className="w-3 h-3 text-brand-accent shrink-0" />
              <span className="truncate max-w-[140px]">{taskTitleShort}</span>
            </span>
          ) : (
            <span className="text-[12px] text-theme-tertiary font-normal shrink-0 hidden sm:inline">
              Overview
            </span>
          )}
        </div>

        {/* Mono URL Subtext */}
        <span className="text-[12px] text-theme-tertiary font-mono truncate hidden lg:inline max-w-[220px]">
          {asset.url}
        </span>
      </div>

      {/* Right Metadata & Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {asset.size && (
          <span className="text-[11px] font-mono text-theme-tertiary hidden sm:inline">
            {asset.size}
          </span>
        )}

        {onEdit && asset.source.kind === "overview" && !isSelecting && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(asset);
            }}
            className="opacity-0 group-hover:opacity-100 transition-opacity"
            title="Edit asset"
            aria-label="Edit asset"
          >
            <PencilSimple className="w-3.5 h-3.5" />
          </Button>
        )}

        {asset.url && !isSelecting && (
          <Button
            variant="ghost"
            size="icon-xs"
            className="opacity-0 group-hover:opacity-100 transition-opacity"
            asChild
          >
            <a
              href={getSafeHref(asset.url, { allowDataImage: true })}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title="Open link"
              aria-label="Open link"
            >
              <ArrowSquareOut className="w-3.5 h-3.5" />
            </a>
          </Button>
        )}

        {onDelete && asset.source.kind === "overview" && !isSelecting && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(asset.id);
            }}
            className="hover:text-semantic-danger opacity-0 group-hover:opacity-100 transition-opacity"
            title="Remove item"
            aria-label="Remove item"
          >
            <Trash className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}

/** Picks the icon for an asset row based on kind/mime. */
function getAssetIcon(asset: ProjectAsset) {
  const lower = asset.url.toLowerCase();
  if (lower.includes("github.com") || lower.includes("gitlab.com") || lower.includes("bitbucket.org")) {
    return <GitBranch className="w-4 h-4 text-brand-accent shrink-0" />;
  }
  if (asset.kind === "link") {
    return <LinkSimple className="w-4 h-4 text-semantic-info shrink-0" />;
  }
  return <FileText className="w-4 h-4 text-semantic-success shrink-0" />;
}
