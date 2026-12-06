"use client";

import { useState, useRef, useEffect } from "react";
import {
  LinkSimple as Link2,
  UploadSimple as Upload,
  Plus,
  Trash,
  ArrowSquareOut as ExternalLink,
  FileText,
  Eye,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { getPreviewUrl } from "@/lib/image-url";
import { ThumbnailImage } from "@/components/ui/thumbnail-image";
import { ImageLightboxModal } from "@/components/ui/overlays/image-lightbox-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn, getSafeHref } from "@/lib/utils";

export interface AttachmentItem {
  id: string;
  type: "link" | "file";
  title: string;
  url?: string | undefined;
  preview_url?: string | undefined;
  size?: string | undefined;
  mimeType?: string | undefined;
}

const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024; // 500MB (matches backend limit)

/** True when the attachment mime/filename indicates an image. */
function isImageAttachment(item: AttachmentItem & { mime_type?: string }): boolean {
  if (!item.url) return false;
  const mime = item.mimeType || item.mime_type;
  if (mime?.startsWith("image/")) return true;
  const lowerTitle = item.title.toLowerCase();
  const lowerUrl = item.url.toLowerCase();
  const imageExtensions = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".avif"];
  return (
    imageExtensions.some((ext) => lowerTitle.endsWith(ext) || lowerUrl.endsWith(ext)) ||
    lowerUrl.startsWith("data:image/")
  );
}

interface TaskAttachmentsSectionProps {
  attachments?: AttachmentItem[];
  onChange?: (attachments: AttachmentItem[]) => void;
  onUploadFile?: (file: File) => Promise<void>;
  onDeleteFile?: (attachmentId: string) => Promise<void>;
}

export function TaskAttachmentsSection({
  attachments = [],
  onChange,
  onUploadFile,
  onDeleteFile,
}: TaskAttachmentsSectionProps) {
  const [linkInput, setLinkInput] = useState("");
  const [linkNameInput, setLinkNameInput] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openPreview = (item: AttachmentItem) => {
    if (!item.url) return;
    setPreviewImage({
      url: item.preview_url || getPreviewUrl(item.url),
      title: item.title,
    });
  };

  // ESC key to close image preview
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && previewImage) {
        setPreviewImage(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewImage]);

  const handleAddLink = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!linkInput.trim()) return;

    let url = linkInput.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }

    const title = linkNameInput.trim() || linkInput.trim();
    const newAttachment: AttachmentItem = {
      id: "att-" + Date.now() + Math.random().toString(36).substr(2, 4),
      type: "link",
      title,
      url,
    };

    const updated = [...attachments, newAttachment];
    if (onChange) onChange(updated);

    setLinkInput("");
    setLinkNameInput("");
    setShowLinkInput(false);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);

    if (onUploadFile) {
      setIsUploading(true);
      try {
        for (const file of fileArray) {
          if (file.size > MAX_FILE_SIZE_BYTES) {
            toast.error(`File "${file.name}" exceeds 500MB max attachment limit.`);
            continue;
          }
          await onUploadFile(file);
        }
      } catch (err) {
        toast.error("Failed to upload file to MinIO: " + (err as Error).message);
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    }
  };

  const handleDeleteAttachment = async (id: string) => {
    if (onDeleteFile) {
      try {
        await onDeleteFile(id);
      } catch (err) {
        toast.error("Failed to delete attachment: " + (err as Error).message);
      }
      return;
    }
    const updated = attachments.filter((item) => item.id !== id);
    if (onChange) onChange(updated);
  };

  return (
    <div className="space-y-3 pt-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider">
          Attachments ({attachments.length})
        </div>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setShowLinkInput(!showLinkInput)}
          className="text-primary h-6 px-2"
        >
          <Plus />
          <span>Add Link</span>
        </Button>
      </div>

      {showLinkInput && (
        <form onSubmit={handleAddLink} className="p-3 bg-surface-l3 border border-border rounded-lg flex flex-col gap-2.5">
          <div className="text-[12px] font-medium text-foreground flex items-center gap-1.5">
            <Link2 className="size-3.5 text-primary" />
            <span>Insert Link Reference</span>
          </div>

          <div className="flex flex-col gap-2">
            <Input
              type="text"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="Paste URL (e.g. https://github.com/org/repo)..."
              className="h-8 text-[13px] bg-surface-l1"
              autoFocus
            />
            <Input
              type="text"
              value={linkNameInput}
              onChange={(e) => setLinkNameInput(e.target.value)}
              placeholder="Link title (optional, e.g. API Docs)..."
              className="h-8 text-[13px] bg-surface-l1"
            />
          </div>

          <div className="flex items-center justify-end gap-1.5 pt-1">
            <Button type="button" variant="ghost" size="xs" onClick={() => setShowLinkInput(false)}>
              Cancel
            </Button>
            <Button type="submit" size="xs" disabled={!linkInput.trim()}>
              Add Link
            </Button>
          </div>
        </form>
      )}

      {/* Input 2: Drop Zone File Upload */}
      <div
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={cn(
          "p-3 bg-surface-l2 hover:bg-surface-l3 border border-dashed border-theme-subtle hover:border-brand-accent/50 rounded-[4px] transition-colors text-center group space-y-1",
          isUploading ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
        )}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelected}
          multiple
          disabled={isUploading}
          className="hidden"
        />
        <div className="flex items-center justify-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          {isUploading ? <Spinner className="size-3.5 text-primary" /> : <Upload className="size-3.5" />}
          <span className="text-[12px] font-medium">{isUploading ? "Uploading files..." : "Click to upload files, drop, or paste (Ctrl+V)"}</span>
        </div>
        <p className="text-[11px] text-theme-tertiary">
          Supports clipboard image paste (Ctrl+V), PNG, JPG, WebP, PDFs, docs up to 500MB
        </p>
      </div>

      {/* Attachments List */}
      {attachments.length > 0 && (
        <div className="space-y-2 pt-1">
          {attachments.map((item) => {
            const hasImage = isImageAttachment(item);

            return (
              <div
                key={item.id}
                className="p-2.5 bg-theme-elevated border border-theme-default rounded-md flex items-center justify-between group hover:border-theme-secondary transition-colors text-[13px]"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  {hasImage && item.url ? (
                    <div
                      onClick={() => openPreview(item)}
                      className="w-10 h-10 rounded-md overflow-hidden bg-surface-l1 border border-theme-subtle shrink-0 cursor-pointer relative group/thumb shadow-xs"
                      title="Click to expand image preview"
                    >
                      <ThumbnailImage
                        src={item.url}
                        alt={item.title}
                        width={200}
                        loading="lazy"
                        expectsVariants={Boolean(item.preview_url)}
                        className="absolute inset-0"
                        imgClassName="w-full h-full object-cover transition-transform duration-200 group-hover/thumb:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
                        <Eye className="w-3.5 h-3.5 text-white" />
                      </div>
                    </div>
                  ) : item.type === "link" ? (
                    <div className="w-9 h-9 rounded-md bg-brand-accent-subtle flex items-center justify-center shrink-0">
                      <Link2 className="w-4 h-4 text-brand-accent" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-md bg-semantic-success-subtle flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-semantic-success" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div
                      className={`text-theme-primary font-medium truncate leading-tight ${
                        hasImage ? "cursor-pointer hover:text-brand-accent transition-colors" : ""
                      }`}
                      onClick={() => {
                        if (hasImage && item.url) {
                          openPreview(item);
                        }
                      }}
                    >
                      {item.title}
                    </div>
                    <div className="text-[11px] text-theme-tertiary truncate mt-0.5">
                      {hasImage
                        ? `Image • ${item.size || "Preview available"}`
                        : item.type === "link"
                        ? item.url
                        : item.size || "File"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {hasImage && item.url && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => openPreview(item)}
                      title="Preview image"
                    >
                      <Eye />
                    </Button>
                  )}

                  {item.url && (
                    <Button asChild variant="ghost" size="icon-xs">
                      <a
                        href={getSafeHref(item.url, { allowDataImage: true })}
                        target={item.url.startsWith("data:") ? "_self" : "_blank"}
                        download={item.url.startsWith("data:") ? item.title : undefined}
                        rel="noreferrer"
                        title={item.url.startsWith("data:") ? "Download file" : "Open link in new tab"}
                      >
                        <ExternalLink />
                      </a>
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => handleDeleteAttachment(item.id)}
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-100 sm:opacity-0 group-hover:opacity-100"
                    title="Remove attachment"
                  >
                    <Trash />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reusable Image Preview Lightbox Modal */}
      <ImageLightboxModal
        isOpen={Boolean(previewImage)}
        imageUrl={previewImage?.url}
        title={previewImage?.title}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}

