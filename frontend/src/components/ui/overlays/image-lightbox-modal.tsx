"use client";

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, ArrowSquareOut, X } from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getOriginalUrl } from "@/lib/image-url";

interface ImageLightboxModalProps {
  isOpen: boolean;
  imageUrl?: string | null | undefined;
  title?: string | null | undefined;
  onClose: () => void;
}

export function ImageLightboxModal({
  isOpen,
  imageUrl,
  title = "Image Preview",
  onClose,
}: ImageLightboxModalProps) {
  const [currentSrc, setCurrentSrc] = useState<string | null>(null);
  const usedOriginalFallback = useRef(false);

  useEffect(() => {
    usedOriginalFallback.current = false;
    setCurrentSrc(imageUrl || null);
  }, [imageUrl]);

  if (!imageUrl) return null;

  const displaySrc = currentSrc || imageUrl;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="max-w-4xl w-[calc(100%-2rem)] p-0 overflow-hidden bg-surface-l5 border-border-strong gap-0"
      >
        <DialogTitle className="sr-only">{title || "Image Preview"}</DialogTitle>
        <div className="w-full flex items-center justify-between py-2.5 px-4 bg-surface-l5 border-b border-border text-foreground">
          <div className="flex items-center gap-2 min-w-0 pr-4">
            <ImageIcon className="size-4 text-primary shrink-0" />
            <span className="text-sm font-medium truncate">{title || "Image Preview"}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button asChild variant="ghost" size="sm">
              <a
                href={getOriginalUrl(imageUrl)}
                target="_blank"
                rel="noreferrer"
                title="Open original image"
              >
                <ArrowSquareOut className="size-3.5" />
                <span className="hidden sm:inline">Open original</span>
              </a>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              title="Close preview (Esc)"
              aria-label="Close preview"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="w-full bg-surface-l1 p-4 flex items-center justify-center overflow-hidden max-h-[78vh]">
          <img
            src={displaySrc}
            alt={title || "Preview"}
            onError={() => {
              if (!usedOriginalFallback.current) {
                usedOriginalFallback.current = true;
                setCurrentSrc(getOriginalUrl(imageUrl));
              }
            }}
            className="max-h-[72vh] max-w-full object-contain rounded-md shadow-2xl"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
