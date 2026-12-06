"use client";

import { useState } from "react";
import { UploadSimple, DownloadSimple, FileText, FileZip, WarningCircle } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { FieldLabel } from "@/components/ui/field";
import { exportFullWorkspaceJSON, importFullWorkspaceJSON } from "@/lib/workspace-backup";
import { workspaceService } from "@/lib/api/services/workspace.service";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface ImportExportWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ImportExportWorkspaceModal({ isOpen, onClose }: ImportExportWorkspaceModalProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"export" | "import">("export");
  const [jsonText, setJsonText] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleExportZip = async () => {
    setIsExportingZip(true);
    try {
      await workspaceService.downloadWorkspaceBackupZip();
      toast.success("Full workspace ZIP archive downloaded!");
      onClose();
    } catch (err: unknown) {
      toast.error("ZIP backup failed: " + (err as Error).message);
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleExportJson = async () => {
    try {
      await exportFullWorkspaceJSON();
      toast.success("Workspace JSON backup downloaded!");
      onClose();
    } catch (err: unknown) {
      toast.error("Export failed: " + (err as Error).message);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith(".zip") || file.type === "application/zip") {
      setZipFile(file);
      setJsonText("");
      setErrorMsg(null);
      return;
    }

    setZipFile(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setJsonText(content);
      setErrorMsg(null);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!zipFile && !jsonText.trim()) {
      setErrorMsg("Please select a .zip / .json backup file or paste JSON.");
      return;
    }

    setIsImporting(true);
    setErrorMsg(null);

    try {
      if (zipFile) {
        const res = await workspaceService.restoreWorkspaceZip(zipFile);
        await queryClient.invalidateQueries();
        toast.success(
          `Restored ${res.projects_restored} projects, ${res.tasks_restored} tasks, ${res.notebooks_restored} notebooks, and ${res.resources_restored} files!`
        );
      } else {
        const result = await importFullWorkspaceJSON(jsonText);
        await queryClient.invalidateQueries();
        toast.success(`Restored ${result.projectCount} projects and ${result.taskCount} tasks!`);
      }
      setZipFile(null);
      setJsonText("");
      onClose();
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || "Failed to restore workspace backup.");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[500px] bg-surface-l5 border-border-strong">
        <DialogHeader>
          <DialogTitle className="text-[17px]">Workspace Backup &amp; Restore</DialogTitle>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setActiveTab(v as "export" | "import");
            setErrorMsg(null);
          }}
        >
          <TabsList className="w-full grid grid-cols-2 bg-surface-l3 border border-border">
            <TabsTrigger value="export">Export Backup</TabsTrigger>
            <TabsTrigger value="import">Restore Backup</TabsTrigger>
          </TabsList>

          <TabsContent value="export" className="flex flex-col gap-4 pt-2">
            <p className="text-[13px] text-muted-foreground leading-relaxed">
              Export your entire personal workspace: full ZIP archive (projects, Markdown notebooks, uploaded SeaweedFS files, and global tags) or lightweight JSON only.
            </p>
            <div className="p-3.5 bg-surface-l3 rounded-md flex flex-col gap-2 border border-border">
              <div className="text-[13px] font-medium text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                <span>Full Archive Contents (.zip)</span>
              </div>
              <ul className="text-[12px] text-muted-foreground flex flex-col gap-1 list-disc list-inside">
                <li>All projects, overview notes, columns, tasks &amp; checklists</li>
                <li>Notebook pages exported as portable <code>.md</code> files</li>
                <li>Uploaded project resources &amp; task attachments</li>
                <li>Global workspace tag library &amp; categories</li>
              </ul>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="secondary" onClick={handleExportJson} className="w-full sm:w-auto">
                <DownloadSimple data-icon="inline-start" />
                <span>Download JSON Only</span>
              </Button>
              <Button type="button" onClick={handleExportZip} disabled={isExportingZip} className="w-full sm:w-auto">
                {isExportingZip ? <Spinner data-icon="inline-start" /> : <FileZip data-icon="inline-start" />}
                <span>{isExportingZip ? "Streaming ZIP..." : "Download Full ZIP"}</span>
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="import" className="flex flex-col gap-3.5 pt-2">
            <p className="text-[13px] text-muted-foreground leading-relaxed">
              Upload a <code>.zip</code> archive or <code>.json</code> backup file (or paste raw JSON) to restore projects, notebooks, and resources into your workspace.
            </p>

            <div className="relative p-4 border border-dashed border-border hover:border-border-strong rounded-md text-center bg-surface-l3/50 transition-colors cursor-pointer">
              <input
                type="file"
                accept=".zip,.json,application/zip,application/json"
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <UploadSimple className="size-4 text-primary mx-auto mb-1" />
              <div className="text-[13px] font-medium text-foreground">
                {zipFile ? `Selected ZIP: ${zipFile.name}` : "Click or drop .zip / .json backup file"}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Supports full ZIP archives (up to 150MB) or JSON backups
              </div>
            </div>

            {!zipFile && (
              <div className="flex flex-col gap-1.5">
                <FieldLabel className="text-[11px] font-mono text-muted-foreground uppercase">
                  Or paste JSON content
                </FieldLabel>
                <Textarea
                  rows={4}
                  value={jsonText}
                  onChange={(e) => {
                    setJsonText(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder='{"version": 1, "projects": [...]}'
                  className="font-mono text-[12px] bg-surface-l3 resize-none"
                />
              </div>
            )}

            {errorMsg && (
              <Alert variant="destructive">
                <WarningCircle />
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" onClick={handleImport} disabled={isImporting || (!zipFile && !jsonText.trim())}>
                {isImporting && <Spinner data-icon="inline-start" />}
                <span>{isImporting ? "Restoring..." : "Restore Workspace"}</span>
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
