"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, DownloadSimple, Check, FileCode, FileZip, Stack, SquaresFour } from "@phosphor-icons/react";
import { ProjectData, projectsService } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FieldLabel } from "@/components/ui/field";
import { toast } from "sonner";
import { buildProjectJSON, ExportScope } from "@/lib/workspace-backup";
import { cn } from "@/lib/utils";

interface ExportJsonModalProps {
  isOpen: boolean;
  project: ProjectData | null;
  onClose: () => void;
}

export function ExportJsonModal({ isOpen, project, onClose }: ExportJsonModalProps) {
  const [scope, setScope] = useState<ExportScope>("project");
  const [copied, setCopied] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isOpen && copiedTimeoutRef.current) {
      clearTimeout(copiedTimeoutRef.current);
      copiedTimeoutRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  const jsonString = useMemo(() => {
    if (!project) return "";
    return JSON.stringify(buildProjectJSON(project, scope), null, 2);
  }, [project, scope]);

  const totalColumns = project?.columns?.length ?? 0;
  const totalTasks =
    project?.columns?.reduce((sum, column) => sum + (column.tasks?.length ?? 0), 0) ?? 0;

  const lineCount = jsonString.split("\n").length;
  const byteSize = jsonString ? (new Blob([jsonString]).size / 1024).toFixed(1) : "0";

  if (!project) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    toast.success("JSON copied to clipboard!");
    if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const slug = project.name.toLowerCase().replace(/\s+/g, "-");
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-${scope}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${scope === "project" ? "full project" : "board only"} JSON.`);
  };

  const handleDownloadZip = async () => {
    setDownloadingZip(true);
    try {
      const slug =
        project.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "project";
      await projectsService.downloadProjectBackupZip(project.id, slug);
      toast.success("Downloaded full project archive (.zip).");
    } catch (err) {
      toast.error((err as Error).message || "Failed to download archive.");
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[540px] bg-surface-l5 border-border-strong">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-6">
            <div className="size-8 rounded-md bg-brand-accent-subtle text-primary flex items-center justify-center shrink-0">
              <FileCode className="size-4" />
            </div>
            <div className="flex flex-col gap-0.5 text-left">
              <DialogTitle className="text-[17px]">Export JSON</DialogTitle>
              <DialogDescription className="text-[12px]">
                {project.name} — portable, no ids included
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-4 min-w-0">
          <div className="flex flex-col gap-1.5 min-w-0">
            <FieldLabel className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
              Export scope
            </FieldLabel>
            <div className="p-1 bg-surface-l3 border border-border rounded-md grid grid-cols-1 sm:grid-cols-2 gap-1">
              <ScopeButton
                active={scope === "project"}
                onClick={() => setScope("project")}
                icon={<Stack className="size-4 text-primary shrink-0" />}
                title="Full project"
                description="Metadata + columns & tasks"
              />
              <ScopeButton
                active={scope === "board"}
                onClick={() => setScope("board")}
                icon={<SquaresFour className="size-4 text-primary shrink-0" />}
                title="Board only"
                description="Columns & tasks — nothing else"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[12px] font-mono text-muted-foreground px-0.5">
            <span>
              {totalColumns} column{totalColumns === 1 ? "" : "s"} · {totalTasks} task
              {totalTasks === 1 ? "" : "s"}
            </span>
            <Badge variant="accent" className="font-mono text-[10px]">
              {scope === "project" ? "PROJECT" : "BOARD"}
            </Badge>
          </div>

          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-center justify-between text-[12px] text-muted-foreground font-mono">
              <span>
                PREVIEW ({lineCount} lines · {byteSize} KB)
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleCopy}
                className="text-primary h-6 px-2 font-sans"
              >
                {copied ? <Check className="text-semantic-success" /> : <Copy />}
                <span>{copied ? "Copied!" : "Copy raw JSON"}</span>
              </Button>
            </div>

            <pre className="w-full p-4 bg-surface-l3 border border-border rounded-md max-h-[240px] overflow-x-auto overflow-y-auto font-mono text-[12px] text-foreground leading-relaxed whitespace-pre selection:bg-primary/30">
              {jsonString}
            </pre>
          </div>
        </div>

        <DialogFooter className="pt-2 border-t border-border sm:justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleDownloadZip}
            disabled={downloadingZip}
            title="Download full project archive (JSON + Markdown notebooks + uploaded resources)"
            className="text-muted-foreground hover:text-foreground"
          >
            <FileZip data-icon="inline-start" />
            <span>{downloadingZip ? "Archiving…" : "Archive (.zip)"}</span>
          </Button>
          <div className="flex items-center gap-2 justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopy}
              className={cn(copied && "text-semantic-success")}
            >
              {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
              <span>{copied ? "Copied" : "Copy JSON"}</span>
            </Button>
            <Button type="button" size="sm" onClick={handleDownload}>
              <DownloadSimple data-icon="inline-start" />
              <span>Download .json</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ScopeButton({
  active,
  onClick,
  icon,
  title,
  description,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-w-0 py-2 px-3 rounded-md text-left transition-colors flex items-center gap-2.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/35",
        active
          ? "bg-surface-l1 text-foreground font-medium border border-border"
          : "text-muted-foreground hover:text-foreground hover:bg-surface-l2 border border-transparent"
      )}
    >
      {icon}
      <div className="min-w-0">
        <div className="text-[13px] leading-snug truncate">{title}</div>
        <div className="text-[11px] text-muted-foreground font-normal truncate">{description}</div>
      </div>
    </button>
  );
}
