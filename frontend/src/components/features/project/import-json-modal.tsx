"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FileCode,
  UploadSimple,
  Clipboard,
  Sparkle,
  Trash,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ArrowCounterClockwise,
  MagicWand,
  Eye,
  Stack,
  SquaresFour,
} from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { FieldLabel } from "@/components/ui/field";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { applyImportCreate, buildProjectJSON, parseImportJSON, ParsedImport } from "@/lib/workspace-backup";
import { IMPORT_AI_EXAMPLE, IMPORT_AI_PROMPT, buildAiPromptWithBoard, buildAiPromptWithExample } from "@/lib/import-template";
import { ProjectData } from "@/lib/api";
import { cn } from "@/lib/utils";

type InputTab = "paste" | "upload" | "template";
type CopiedFlag = "prompt" | "example" | "both" | "board" | null;

interface ImportJsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "replace";
  project?: ProjectData | null;
  onReady?: (parsed: ParsedImport) => void;
  onSuccess?: (project: ProjectData) => void;
}

export function ImportJsonModal({
  isOpen,
  onClose,
  mode,
  project,
  onReady,
  onSuccess,
}: ImportJsonModalProps) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<InputTab>("paste");
  const [jsonText, setJsonText] = useState("");
  const [step, setStep] = useState<"input" | "preview">("input");
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promptText, setPromptText] = useState(IMPORT_AI_PROMPT);
  const [copiedFlag, setCopiedFlag] = useState<CopiedFlag>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setStep("input");
    setParsed(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen && copyTimeoutRef.current) {
      clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const copyText = useCallback((text: string, flag: CopiedFlag) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedFlag(flag);
        if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
        copyTimeoutRef.current = setTimeout(() => setCopiedFlag(null), 2000);
      })
      .catch(() => toast.error("Failed to copy to clipboard."));
  }, []);

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.warning("Clipboard is empty");
        return;
      }
      setJsonText(text);
      setError(null);
      toast.success("Pasted JSON from clipboard!");
    } catch {
      toast.error("Failed to read clipboard. Please paste manually.");
    }
  };

  const handleFormatJson = () => {
    if (!jsonText.trim()) return;
    try {
      const parsedJson = JSON.parse(jsonText);
      setJsonText(JSON.stringify(parsedJson, null, 2));
      setError(null);
      toast.success("JSON formatted successfully!");
    } catch {
      setError("Invalid JSON syntax. Cannot format.");
      toast.error("Invalid JSON syntax.");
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
        setJsonText(text);
        setError(null);
        toast.success(`File "${file.name}" loaded successfully!`);
      } catch {
        setError("Invalid JSON file syntax. Please ensure the file is valid JSON.");
        toast.error("Invalid JSON file syntax.");
      }
    };
    reader.readAsText(file);
  };

  const handlePreview = () => {
    if (!jsonText.trim()) {
      setError("Please paste JSON content or upload a JSON file.");
      return;
    }
    setError(null);
    try {
      const result = parseImportJSON(jsonText);
      if (mode === "replace") {
        if (!project) {
          setError("The board is still loading — try again in a moment.");
          return;
        }
        onReady?.(result);
        onClose();
        return;
      }
      setParsed(result);
      setStep("preview");
    } catch (err: unknown) {
      const msg = (err as Error).message || "Invalid JSON.";
      setError(msg);
      toast.error(msg);
    }
  };

  const handleCreate = async () => {
    if (!parsed) return;
    setIsImporting(true);
    setError(null);
    try {
      const result = await applyImportCreate(parsed);
      await queryClient.invalidateQueries();
      toast.success(`Project "${result.project.name}" created with ${result.tasksAdded} tasks.`);
      setJsonText("");
      onSuccess?.(result.project);
      onClose();
    } catch (err: unknown) {
      const msg = (err as Error).message || "Failed to create project.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsImporting(false);
    }
  };

  const lineCount = useMemo(() => jsonText.split("\n").length, [jsonText]);
  const byteSize = useMemo(
    () => (jsonText ? (new Blob([jsonText]).size / 1024).toFixed(1) : "0"),
    [jsonText]
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[560px] bg-surface-l5 border-border-strong">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-6">
            <div className="size-8 rounded-md bg-brand-accent-subtle flex items-center justify-center text-primary shrink-0">
              <FileCode className="size-4" />
            </div>
            <div className="flex flex-col gap-0.5 text-left">
              <DialogTitle className="text-[17px]">Import JSON</DialogTitle>
              <DialogDescription className="text-[12px]">
                {mode === "replace"
                  ? `Replace the board of "${project?.name ?? "this project"}" — no new project is created`
                  : "Create a new project from JSON"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {step === "input" ? (
          <div className="flex flex-col gap-4">
            <Tabs value={tab} onValueChange={(v) => setTab(v as InputTab)}>
              <TabsList className="w-full grid grid-cols-3 bg-surface-l3 border border-border">
                <TabsTrigger value="paste" className="text-[12.5px]">Paste Code</TabsTrigger>
                <TabsTrigger value="upload" className="text-[12.5px]">Upload File</TabsTrigger>
                <TabsTrigger value="template" className="text-[12.5px]">
                  <MagicWand />
                  <span>Template AI</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {tab === "paste" && (
              <div className="flex flex-col gap-1.5">
                <Textarea
                  rows={8}
                  value={jsonText}
                  onChange={(e) => {
                    setJsonText(e.target.value);
                    setError(null);
                  }}
                  placeholder={`{\n  "name": "My Project",\n  "description": "JSON spec from ChatGPT / Claude",\n  "columns": [\n    { "name": "Todo", "tasks": ["First task"] }\n  ]\n}`}
                  className="font-mono text-[12px] bg-surface-l3 resize-none leading-relaxed"
                />
                {jsonText && (
                  <div className="text-[11px] font-mono text-muted-foreground text-right pr-1">
                    {lineCount} lines · {byteSize} KB
                  </div>
                )}
              </div>
            )}

            {tab === "upload" && (
              <div className="p-8 rounded-md border border-dashed border-border hover:border-border-strong text-center bg-surface-l3/50 hover:bg-surface-l3 transition-colors cursor-pointer relative group">
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <UploadSimple className="size-7 text-muted-foreground group-hover:text-primary transition-colors mx-auto mb-2" />
                <div className="text-[14px] font-medium text-foreground">
                  {jsonText ? "File loaded into editor" : "Click to select a .json file"}
                </div>
                <div className="text-[12px] text-muted-foreground mt-1">
                  Project or board JSON files
                </div>
              </div>
            )}

            {tab === "template" && (
              <TemplatePanel
                project={project}
                promptText={promptText}
                onPromptChange={setPromptText}
                copiedFlag={copiedFlag}
                onCopy={copyText}
              />
            )}

            {tab !== "template" && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Button type="button" variant="secondary" size="xs" onClick={handlePasteClipboard} className="text-primary">
                    <Clipboard />
                    <span>Paste Clipboard</span>
                  </Button>
                  {jsonText && (
                    <>
                      <Button type="button" variant="secondary" size="xs" onClick={handleFormatJson} title="Prettify JSON">
                        <Sparkle />
                        <span>Format</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => {
                          setJsonText("");
                          setError(null);
                        }}
                        className="text-muted-foreground hover:text-destructive"
                        title="Clear text"
                      >
                        <Trash />
                      </Button>
                    </>
                  )}
                </div>

                {mode === "replace" && jsonText && (
                  <span className="text-[11px] text-muted-foreground">
                    Preview will show changes on the board
                  </span>
                )}
              </div>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter className="pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" size="sm" onClick={handlePreview} disabled={!jsonText.trim()}>
                {mode === "replace" ? (
                  <>
                    <Eye data-icon="inline-start" />
                    <span>Preview on board</span>
                  </>
                ) : (
                  <>
                    <span>Preview</span>
                    <ArrowRight data-icon="inline-end" />
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          parsed && (
            <div className="flex flex-col gap-4">
              <CreateSummary parsed={parsed} />
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <DialogFooter className="pt-2 border-t border-border">
                <Button type="button" variant="ghost" size="sm" onClick={() => setStep("input")}>
                  <ArrowLeft data-icon="inline-start" />
                  <span>Back</span>
                </Button>
                <Button type="button" size="sm" onClick={handleCreate} disabled={isImporting}>
                  {isImporting ? <Spinner data-icon="inline-start" /> : null}
                  <span>{isImporting ? "Creating…" : "Create project"}</span>
                  {!isImporting && <ArrowRight data-icon="inline-end" />}
                </Button>
              </DialogFooter>
            </div>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}

function TemplatePanel({
  project,
  promptText,
  onPromptChange,
  copiedFlag,
  onCopy,
}: {
  project?: ProjectData | null | undefined;
  promptText: string;
  onPromptChange: (value: string) => void;
  copiedFlag: CopiedFlag;
  onCopy: (text: string, flag: CopiedFlag) => void;
}) {
  const currentBoardPrompt = useMemo(() => {
    if (!project) return null;
    return buildAiPromptWithBoard(buildProjectJSON(project, "board"), promptText);
  }, [project, promptText]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <FieldLabel className="text-[11px] font-mono text-muted-foreground uppercase tracking-wide">
            AI prompt · editable
          </FieldLabel>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onPromptChange(IMPORT_AI_PROMPT)}
              title="Reset prompt to default"
            >
              <ArrowCounterClockwise />
              <span>Reset</span>
            </Button>
            <SmallCopyButton
              label={copiedFlag === "prompt" ? "Copied" : "Copy"}
              copied={copiedFlag === "prompt"}
              onClick={() => onCopy(promptText, "prompt")}
            />
          </div>
        </div>
        <Textarea
          rows={6}
          value={promptText}
          onChange={(e) => onPromptChange(e.target.value)}
          className="font-mono text-[11.5px] bg-surface-l3 resize-none leading-relaxed"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <FieldLabel className="text-[11px] font-mono text-muted-foreground uppercase tracking-wide">
            Example JSON
          </FieldLabel>
          <SmallCopyButton
            label={copiedFlag === "example" ? "Copied" : "Copy"}
            copied={copiedFlag === "example"}
            onClick={() => onCopy(IMPORT_AI_EXAMPLE, "example")}
          />
        </div>
        <pre className="w-full p-3.5 bg-surface-l3 border border-border rounded-md max-h-[160px] overflow-x-auto overflow-y-auto font-mono text-[11px] whitespace-pre leading-relaxed text-foreground selection:bg-primary/30">
          {IMPORT_AI_EXAMPLE}
        </pre>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        {currentBoardPrompt && (
          <Button
            type="button"
            onClick={() => onCopy(currentBoardPrompt, "board")}
            className="flex-1"
          >
            {copiedFlag === "board" ? <Check data-icon="inline-start" /> : <MagicWand data-icon="inline-start" />}
            <span>{copiedFlag === "board" ? "Copied current board!" : "Copy prompt + current board"}</span>
          </Button>
        )}
        <Button
          type="button"
          variant={currentBoardPrompt ? "secondary" : "primary"}
          onClick={() => onCopy(buildAiPromptWithExample(promptText), "both")}
          className="flex-1"
        >
          {copiedFlag === "both" ? <Check data-icon="inline-start" /> : <MagicWand data-icon="inline-start" />}
          <span>{copiedFlag === "both" ? "Copied example!" : "Copy prompt + example"}</span>
        </Button>
      </div>
      <p className="text-[11.5px] text-muted-foreground leading-relaxed">
        Paste this into ChatGPT, Claude, or Gemini Web, get JSON back, then switch to{" "}
        <span className="text-foreground font-medium">Paste Code</span> to import it.
      </p>
    </div>
  );
}

function SmallCopyButton({
  label,
  copied,
  onClick,
}: {
  label: string;
  copied: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="xs"
      onClick={onClick}
      className={cn(copied && "text-semantic-success border-semantic-success/30")}
    >
      {copied ? <Check /> : <Copy />}
      <span>{label}</span>
    </Button>
  );
}

function CreateSummary({ parsed }: { parsed: ParsedImport }) {
  const totalTasks = parsed.columns.reduce((sum, column) => sum + column.tasks.length, 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="p-4 rounded-md border border-primary/40 bg-brand-accent-subtle flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-md bg-brand-accent-subtle text-primary flex items-center justify-center shrink-0">
            {parsed.kind === "project" ? <Stack className="size-4" /> : <SquaresFour className="size-4" />}
          </div>
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-foreground truncate">
              {parsed.kind === "project" ? parsed.name ?? "Untitled project" : "Board only (no metadata)"}
            </div>
            <div className="text-[11.5px] text-muted-foreground font-mono uppercase tracking-wide">
              {parsed.kind} · {parsed.columns.length} column{parsed.columns.length === 1 ? "" : "s"} · {totalTasks} task
              {totalTasks === 1 ? "" : "s"}
            </div>
          </div>
        </div>

        {parsed.kind === "project" && (parsed.description || parsed.color || parsed.icon) && (
          <div className="text-[12px] text-muted-foreground leading-relaxed">
            {parsed.description ? <p>{parsed.description}</p> : null}
            {(parsed.color || parsed.icon) && (
              <p className="text-[11px] font-mono mt-1">
                {parsed.icon ? `${parsed.icon} ` : ""}
                {parsed.color ? `#${parsed.color.replace("#", "")}` : ""}
              </p>
            )}
          </div>
        )}

        {parsed.columns.length > 0 && (
          <div className="max-h-[180px] overflow-y-auto flex flex-col gap-1 pr-1">
            {parsed.columns.map((column, index) => (
              <div
                key={`${column.name}-${index}`}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-surface-l2 border border-border"
              >
                <span
                  className="size-2 rounded-full shrink-0"
                  style={{ backgroundColor: column.color || "#5e6ad2" }}
                />
                <span className="text-[12.5px] font-medium text-foreground truncate flex-1">{column.name}</span>
                <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                  {column.tasks.length} task{column.tasks.length === 1 ? "" : "s"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[12px] text-muted-foreground leading-relaxed">
        A new project will be created. All ids are generated by the backend — nothing from the JSON is reused.
      </p>
    </div>
  );
}
