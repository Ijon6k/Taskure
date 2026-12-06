"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Trash, UploadSimple, Check } from "@phosphor-icons/react";
import { projectsService } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const PRESET_BANNERS = {
  dark: [
    { id: "topo-dark", label: "Topographic", src: "/banners/topo-dark.webp" },
    { id: "grid-dark", label: "Architectural Grid", src: "/banners/grid-dark.webp" },
    { id: "horizon-dark", label: "Horizon Glow", src: "/banners/horizon-dark.webp" },
    { id: "waves-dark", label: "Minimal Waves", src: "/banners/waves-dark.webp" },
  ],
  light: [
    { id: "topo-light", label: "Topographic Light", src: "/banners/topo-light.webp" },
    { id: "grid-light", label: "Architectural Light", src: "/banners/grid-light.webp" },
    { id: "horizon-light", label: "Horizon Mist", src: "/banners/horizon-light.webp" },
    { id: "waves-light", label: "Minimal Waves Light", src: "/banners/waves-light.webp" },
  ],
} as const;

interface ProjectBannerProps {
  projectId: string;
  bannerUrl?: string | undefined;
  isPickerOpen: boolean;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  onUpdated: () => void;
}

export function ProjectBanner({
  projectId,
  bannerUrl,
  isPickerOpen,
  onOpenPicker,
  onClosePicker,
  onUpdated,
}: ProjectBannerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSelectPreset = async (src: string) => {
    setBusy(true);
    try {
      await projectsService.updateProject(projectId, { banner_url: src });
      onUpdated();
      onClosePicker();
      toast.success("Cover updated");
    } catch (err) {
      toast.error((err as Error).message || "Failed to update cover");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileInputRef.current) fileInputRef.current.value = "";
    setBusy(true);
    try {
      await projectsService.uploadBanner(projectId, file);
      onUpdated();
      onClosePicker();
      toast.success("Custom cover uploaded (WebP)");
    } catch (err) {
      toast.error((err as Error).message || "Failed to upload cover");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      await projectsService.deleteBanner(projectId);
      onUpdated();
      onClosePicker();
      toast.success("Cover removed");
    } catch (err) {
      toast.error((err as Error).message || "Failed to remove cover");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {bannerUrl && (
        <div className="w-full h-36 sm:h-44 relative group overflow-hidden border-b border-theme-subtle bg-surface-l1 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bannerUrl}
            alt="Project cover"
            className="w-full h-full object-cover object-center select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-3 right-4 flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={onOpenPicker}
              disabled={busy}
              className="bg-surface-l1/90 backdrop-blur-md border border-border/80 shadow-sm"
            >
              <ImageIcon />
              <span>Change cover</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              onClick={handleRemove}
              disabled={busy}
              title="Remove cover"
              aria-label="Remove cover"
              className="bg-surface-l1/90 backdrop-blur-md border border-border/80 text-destructive hover:text-destructive shadow-sm"
            >
              <Trash />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={isPickerOpen} onOpenChange={(open) => !open && onClosePicker()}>
        <DialogContent className="sm:max-w-[560px] bg-surface-l5 border-border-strong">
          <DialogHeader>
            <DialogTitle className="text-[16px]">Project Cover</DialogTitle>
            <DialogDescription className="text-[12px]">
              Choose a minimalist preset or upload your own image (auto-compressed to crisp WebP).
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="dark" className="w-full">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
              <TabsList className="bg-surface-l3 border border-border">
                <TabsTrigger value="dark">Dark</TabsTrigger>
                <TabsTrigger value="light">Light</TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy}
                >
                  {busy ? <Spinner data-icon="inline-start" /> : <UploadSimple data-icon="inline-start" />}
                  <span>Upload Image</span>
                </Button>
                {bannerUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemove}
                    disabled={busy}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash data-icon="inline-start" />
                    <span>Remove</span>
                  </Button>
                )}
              </div>
            </div>

            {(["dark", "light"] as const).map((group) => (
              <TabsContent key={group} value={group} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {PRESET_BANNERS[group].map((preset) => {
                  const active = bannerUrl === preset.src;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.src)}
                      disabled={busy}
                      className={cn(
                        "group/item relative rounded-lg overflow-hidden border text-left transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                        active ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-border-strong"
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preset.src}
                        alt={preset.label}
                        className="w-full h-20 object-cover"
                      />
                      <div className="px-2.5 py-1.5 bg-surface-l2 flex items-center justify-between text-[12px] text-foreground">
                        <span className="truncate">{preset.label}</span>
                        {active && <Check className="size-3.5 text-primary shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </TabsContent>
            ))}
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}

