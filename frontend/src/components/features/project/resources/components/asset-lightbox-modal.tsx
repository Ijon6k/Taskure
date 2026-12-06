"use client";

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, ArrowSquareOut, X } from "@phosphor-icons/react";
import { ProjectAsset } from "../types";
import { getOriginalUrl, getPreviewUrl } from "@/lib/image-url";
import { getSafeHref } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface AssetLightboxModalProps {
  asset: ProjectAsset | null;
  onClose: () => void;
}

export function AssetLightboxModal({
  asset,
  onClose,
}: AssetLightboxModalProps) {
  const [imgSrc, setImgSrc] = useState<string | undefined>(undefined);
  const usedOriginalFallback = useRef(false);

  // Reset the displayed image whenever a different asset is opened.
  useEffect(() => {
    if (!asset) return;
    usedOriginalFallback.current = false;
    setImgSrc(asset.previewUrl || getPreviewUrl(asset.url));
  }, [asset]);

  return (
    <Dialog open={Boolean(asset)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-5xl w-[92vw] max-h-[92vh] p-0 gap-0 bg-surface-l0 border-theme-subtle overflow-hidden"
      >
        <DialogTitle className="sr-only">
          {asset ? asset.title : "Asset Preview"}
        </DialogTitle>
        {asset && (
          <>
            {/* Top Header */}
            <div className="w-full flex items-center justify-between py-2.5 px-4 bg-surface-l5 border-b border-theme-subtle text-theme-primary">
              <div className="flex items-center gap-2.5 min-w-0 pr-4">
                <ImageIcon className="w-4 h-4 text-brand-accent shrink-0" />
                <span className="text-sm font-semibold truncate">{asset.title}</span>
                <span className="text-[11px] text-theme-tertiary font-mono shrink-0">
                  ({asset.source.label})
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button variant="secondary" size="xs" asChild>
                  <a
                    href={getSafeHref(asset.url, { allowDataImage: true })}
                    target="_blank"
                    rel="noreferrer"
                    title="Open original image"
                  >
                    <ArrowSquareOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Open original</span>
                  </a>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={onClose}
                  title="Close (Esc)"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Photo Canvas */}
            <div className="w-full bg-surface-l0 p-4 flex items-center justify-center overflow-hidden max-h-[82vh]">
              <img
                src={imgSrc}
                alt={asset.title}
                onError={() => {
                  // Variant may still be generating; fall back to the original once.
                  if (!usedOriginalFallback.current) {
                    usedOriginalFallback.current = true;
                    setImgSrc(getOriginalUrl(asset.url));
                  }
                }}
                className="max-h-[76vh] max-w-full object-contain rounded-md shadow-2xl"
              />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
