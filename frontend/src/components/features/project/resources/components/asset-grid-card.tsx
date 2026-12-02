"use client";

import { Eye, ArrowSquareOut, Trash, PencilSimple, CheckSquare } from "@phosphor-icons/react";
import { ProjectAsset } from "../types";
import { getSafeHref } from "@/lib/utils";
import { ThumbnailImage } from "@/components/ui/thumbnail-image";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

interface AssetGridCardProps {
  asset: ProjectAsset;
  onPreview?: ((asset: ProjectAsset) => void) | undefined;
  onEdit?: ((asset: ProjectAsset) => void) | undefined;
  onDelete?: ((id: string) => void) | undefined;
  onOpenTask?: ((taskId: string) => void) | undefined;
  isSelecting?: boolean | undefined;
  isSelected?: boolean | undefined;
  onToggleSelect?: ((id: string) => void) | undefined;
}

export function AssetGridCard({
  asset,
  onPreview,
  onEdit,
  onDelete,
  onOpenTask,
  isSelecting = false,
  isSelected = false,
  onToggleSelect,
}: AssetGridCardProps) {
  const handleClick = () => {
    if (isSelecting && onToggleSelect) {
      onToggleSelect(asset.id);
    } else if (onPreview) {
      onPreview(asset);
    }
  };

  const taskTitleShort = asset.source.label.replace(/^Task:\s*/i, "Task • ");

  return (
    <div
      onClick={handleClick}
      className={`group relative flex flex-col transition-all select-none cursor-pointer [content-visibility:auto] [contain-intrinsic-size:240px] ${
        isSelected ? "opacity-90" : ""
      }`}
    >
      {/* 1. Image Canvas */}
      <div
        className={`relative aspect-[4/3] w-full rounded-md overflow-hidden bg-surface-l0 border transition-all ${
          isSelected
            ? "border-brand-accent ring-2 ring-brand-accent/40"
            : "border-theme-subtle group-hover:border-theme-default"
        }`}
      >
        {asset.url ? (
          <ThumbnailImage
            src={asset.url}
            alt={asset.title}
            width={400}
            loading="lazy"
            expectsVariants={Boolean(asset.previewUrl)}
            className="absolute inset-0"
            imgClassName="w-full h-full object-cover group-hover:scale-102"
            skeleton={
              <div className="absolute inset-0 bg-surface-l2 animate-pulse flex items-center justify-center z-10">
                <span className="w-5 h-5 rounded-full border-2 border-theme-subtle border-t-brand-accent animate-spin" />
              </div>
            }
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-theme-tertiary font-mono text-xs">
            No Preview
          </div>
        )}

        {/* Checkbox (Selection Mode) */}
        {isSelecting && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-2.5 left-2.5 z-20"
          >
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect && onToggleSelect(asset.id)}
              aria-label={`Select ${asset.title}`}
              className="w-5 h-5 bg-surface-l2 shadow-xs"
            />
          </div>
        )}

        {/* Hover Action Controls */}
        {!isSelecting && (
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {asset.url && onPreview && (
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  onPreview(asset);
                }}
                title="Expand Preview"
                aria-label="Expand Preview"
              >
                <Eye className="w-3.5 h-3.5" />
              </Button>
            )}

            {onEdit && asset.source.kind === "overview" && (
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(asset);
                }}
                title="Edit Asset"
                aria-label="Edit Asset"
              >
                <PencilSimple className="w-3.5 h-3.5" />
              </Button>
            )}

            {asset.url && (
              <Button variant="secondary" size="icon-xs" asChild>
                <a
                  href={getSafeHref(asset.url, { allowDataImage: true })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title="Open Link"
                  aria-label="Open Link"
                >
                  <ArrowSquareOut className="w-3.5 h-3.5" />
                </a>
              </Button>
            )}

            {onDelete && asset.source.kind === "overview" && (
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(asset.id);
                }}
                className="hover:bg-semantic-danger hover:text-on-accent"
                title="Delete Asset"
                aria-label="Delete Asset"
              >
                <Trash className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* 2. Quiet Editorial Metadata (Aligned Icon & Clickable Task Link) */}
      <div className="pt-2.5 px-0.5 space-y-0.5 min-w-0">
        <p className="text-[13.5px] font-medium text-theme-primary truncate leading-snug" title={asset.title}>
          {asset.title}
        </p>

        <div className="flex items-center justify-between text-[12px] text-theme-tertiary gap-2">
          {/* Clickable Source Origin */}
          {asset.source.kind === "task" ? (
            <span
              onClick={(e) => {
                if (asset.source.taskId && onOpenTask) {
                  e.stopPropagation();
                  onOpenTask(asset.source.taskId);
                }
              }}
              className="truncate flex items-center gap-1 font-normal text-theme-tertiary hover:text-brand-accent transition-colors cursor-pointer"
              title={`Open ${asset.source.label}`}
            >
              <CheckSquare className="w-3 h-3 text-brand-accent shrink-0" />
              <span className="truncate max-w-[140px]">{taskTitleShort}</span>
            </span>
          ) : (
            <span className="text-theme-tertiary font-normal truncate">Overview</span>
          )}

          {asset.size && <span className="font-mono text-[11px] shrink-0 text-theme-tertiary">{asset.size}</span>}
        </div>
      </div>
    </div>
  );
}
