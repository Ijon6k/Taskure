"use client";

import { useState, useEffect } from "react";
import { PencilSimple } from "@phosphor-icons/react";
import { ProjectAsset } from "../types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";

interface AssetEditModalProps {
  asset: ProjectAsset | null;
  isOpen: boolean;
  onSave: (id: string, newTitle: string, newUrl?: string) => Promise<void>;
  onClose: () => void;
}

export function AssetEditModal({
  asset,
  isOpen,
  onSave,
  onClose,
}: AssetEditModalProps) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (asset) {
      setTitle(asset.title);
      setUrl(asset.url);
    }
  }, [asset]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset || !title.trim()) return;

    setIsSubmitting(true);
    try {
      await onSave(asset.id, title.trim(), url.trim());
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen && Boolean(asset)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-surface-l2 border-theme-subtle">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-brand-accent-subtle flex items-center justify-center shrink-0">
              <PencilSimple className="w-4 h-4 text-brand-accent" />
            </div>
            <div>
              <DialogTitle>Edit Asset Details</DialogTitle>
              <DialogDescription>
                Update name or link reference for this project asset.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field>
            <FieldLabel htmlFor="asset-edit-title">Asset Title</FieldLabel>
            <Input
              id="asset-edit-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Asset title..."
              required
            />
          </Field>

          {asset?.kind === "link" && (
            <Field>
              <FieldLabel htmlFor="asset-edit-url">Asset URL / Reference</FieldLabel>
              <Input
                id="asset-edit-url"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="font-mono"
              />
            </Field>
          )}

          <DialogFooter className="pt-2 border-t border-theme-subtle">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting || !title.trim()}
            >
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
