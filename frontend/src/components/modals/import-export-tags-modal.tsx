"use client";

import { useState, useMemo } from "react";
import {
  Copy,
  DownloadSimple,
  Check,
  FileCode,
  UploadSimple,
  ArrowRight,
  Clipboard,
} from "@phosphor-icons/react";
import { exportTagsJson, importTagsJson } from "@/lib/tags";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";

interface ImportExportTagsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ImportExportTagsModal({ isOpen, onClose, onSuccess }: ImportExportTagsModalProps) {
  const [activeTab, setActiveTab] = useState<"export" | "import">("export");
  const [importText, setImportText] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportedJson = useMemo(() => {
    return exportTagsJson();
  }, [isOpen]);

  const handleCopy = () => {
    navigator.clipboard.writeText(exportedJson);
    setCopied(true);
    toast.success("Tag Templates JSON copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(exportedJson);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "kanban-tag-templates.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast.success("Downloaded tag templates JSON!");
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.warning("Clipboard is empty");
        return;
      }
      setImportText(text);
      setError(null);
      toast.success("Pasted JSON from clipboard!");
    } catch {
      toast.error("Failed to read clipboard. Please paste manually.");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        JSON.parse(text);
        setImportText(text);
        setError(null);
        toast.success(`File "${file.name}" loaded!`);
      } catch {
        setError("Invalid JSON file. Please check syntax.");
        toast.error("Invalid JSON file syntax.");
      }
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = () => {
    if (!importText.trim()) {
      setError("Please paste or upload JSON tag templates.");
      return;
    }

    const res = importTagsJson(importText);
    if (res.success) {
      toast.success(res.message);
      if (onSuccess) onSuccess();
      onClose();
    } else {
      setError(res.message);
      toast.error(res.message);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[540px] bg-surface-l5 border-border-strong">
        <DialogHeader>
          <div className="flex items-center gap-2.5 pr-6">
            <div className="size-8 rounded-md bg-brand-accent-subtle flex items-center justify-center text-primary shrink-0">
              <FileCode className="size-4" />
            </div>
            <div className="text-left">
              <DialogTitle className="text-[17px]">Tag Templates JSON</DialogTitle>
              <DialogDescription className="text-[12px]">
                Backup, export, or import your Global Tag Categories &amp; Templates.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "export" | "import")}>
          <TabsList className="w-full grid grid-cols-2 bg-surface-l3 border border-border">
            <TabsTrigger value="export">Export Tags JSON</TabsTrigger>
            <TabsTrigger value="import">Import Tags JSON</TabsTrigger>
          </TabsList>

          <TabsContent value="export" className="flex flex-col gap-3 pt-2">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>TAG TEMPLATES SPEC</span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleCopy}
                className="text-primary h-6 px-2 font-sans"
              >
                {copied ? <Check className="text-semantic-success" /> : <Copy />}
                <span>{copied ? "Copied" : "Copy Raw JSON"}</span>
              </Button>
            </div>

            <div className="p-3 bg-surface-l1 border border-border rounded-md max-h-[220px] overflow-y-auto font-mono text-[12px] text-semantic-success whitespace-pre selection:bg-primary/30">
              {exportedJson}
            </div>

            <DialogFooter className="pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
                <Copy data-icon="inline-start" />
                <span>Copy JSON</span>
              </Button>
              <Button type="button" size="sm" onClick={handleDownload}>
                <DownloadSimple data-icon="inline-start" />
                <span>Download .json</span>
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="import" className="flex flex-col gap-3 pt-2">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>PASTE OR UPLOAD TAGS JSON</span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handlePasteClipboard}
                className="text-primary h-6 px-2 font-sans"
              >
                <Clipboard />
                <span>Paste Clipboard</span>
              </Button>
            </div>

            <Textarea
              rows={6}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setError(null);
              }}
              placeholder={`{\n  "_instructions": "Color names: gray, blue, cyan, emerald, green, lime, amber, yellow, orange, coral, red, soft-red, pink, soft-pink, violet, purple, indigo",\n  "categories": [\n    { "id": "cat-activity", "name": "Activity Type" }\n  ],\n  "tags": [\n    { "id": "t-meeting", "name": "Meeting", "color": "purple", "categoryId": "cat-activity" },\n    { "id": "t-urgent", "name": "Urgent", "color": "red" }\n  ]\n}`}
              className="font-mono text-[12px] bg-surface-l1 resize-none overflow-y-auto"
            />

            <div className="border border-dashed border-border hover:border-border-strong rounded-md p-3 text-center bg-surface-l2 transition-colors cursor-pointer relative">
              <input
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <div className="flex items-center justify-center gap-2 text-[12px] text-muted-foreground">
                <UploadSimple className="size-4" />
                <span>{importText ? "File loaded into editor" : "Or click to upload .json file"}</span>
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter className="pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" size="sm" onClick={handleImportSubmit} disabled={!importText.trim()}>
                <span>Import Tag Templates</span>
                <ArrowRight data-icon="inline-end" />
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
