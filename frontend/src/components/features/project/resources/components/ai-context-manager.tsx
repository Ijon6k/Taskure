"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Code, Database, BookOpen, Trash, CheckCircle, FileText } from "@phosphor-icons/react";
import { ProjectContextData } from "@/lib/api";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ApiContextRecord {
  id: string;
  content: string;
  context_type: string;
  project_id: string;
  metadata?: { title?: string; doc_type?: string };
  created_at: string;
}

interface AiContextManagerProps {
  projectId: string;
  contexts?: ProjectContextData[] | undefined;
}

function toDisplayDoc(rec: ApiContextRecord, fallbackProjectId: string): ProjectContextData {
  const titleFromMeta = rec.metadata?.title;
  const idx = rec.content.indexOf(": ");
  const derivedTitle = titleFromMeta || (idx > 0 ? rec.content.slice(0, idx) : "Project Document");
  const derivedBody = !titleFromMeta && idx > 0 ? rec.content.slice(idx + 2) : rec.content;
  return {
    id: rec.id,
    title: derivedTitle,
    content: derivedBody,
    context_type: rec.metadata?.doc_type || rec.context_type || "document",
    project_id: rec.project_id || fallbackProjectId,
    created_at: rec.created_at,
  };
}

export function AiContextManager({
  projectId,
  contexts = [],
}: AiContextManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState("api_spec");
  const [docContent, setDocContent] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [docList, setDocList] = useState<ProjectContextData[]>(contexts);

  const loadDocs = useCallback(async () => {
    if (!projectId) return;
    try {
      const res = await apiClient.get<ApiContextRecord[]>(`/projects/${projectId}/contexts`);
      setDocList((res.data || []).map((r) => toDisplayDoc(r, projectId)));
    } catch {
      // Keep fallback contexts if request fails
    }
  }, [projectId]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;

    setIsSaving(true);
    try {
      const res = await apiClient.post<ApiContextRecord>(`/projects/${projectId}/contexts`, {
        title: docTitle.trim(),
        content: docContent.trim(),
        context_type: docType,
        metadata: { title: docTitle.trim(), doc_type: docType },
      });
      const created = toDisplayDoc(res.data, projectId);
      setDocList((prev) => [created, ...prev]);
      setDocTitle("");
      setDocContent("");
      setIsAdding(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      toast.success("Document saved to AI context");
    } catch (err) {
      toast.error((err as Error).message || "Failed to save AI context document");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    try {
      await apiClient.delete(`/projects/${projectId}/contexts/${id}`);
      setDocList((prev) => prev.filter((d) => d.id !== id));
      toast.success("Document removed");
    } catch (err) {
      toast.error((err as Error).message || "Failed to delete document");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="section-title !mb-0">AI Context Docs</h3>
          <p className="text-[12px] text-theme-tertiary pt-0.5">
            Technical specs, schemas, and notes indexed for AI context.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setIsAdding(!isAdding)}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Document</span>
        </Button>
      </div>

      {saveSuccess && (
        <Alert className="bg-semantic-success-subtle border-semantic-success/30 text-semantic-success">
          <CheckCircle className="w-4 h-4 text-semantic-success" />
          <AlertDescription className="text-semantic-success">
            Document saved to AI context.
          </AlertDescription>
        </Alert>
      )}

      {/* Add Context Form */}
      {isAdding && (
        <Card className="p-4 bg-surface-l3 border-theme-subtle animate-in fade-in duration-150">
          <form onSubmit={handleCreateDoc} className="space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-accent" />
              <span className="text-sm font-medium text-theme-primary">
                Add Project Document
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document title..."
                  required
                />
              </div>
              <div>
                <Select value={docType} onValueChange={(val) => setDocType(val)}>
                  <SelectTrigger className="h-9 bg-surface-l3 border-theme-subtle text-sm">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="api_spec">API Specification</SelectItem>
                      <SelectItem value="database_schema">Database Schema</SelectItem>
                      <SelectItem value="architecture">Architecture Note</SelectItem>
                      <SelectItem value="requirement">Requirements</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Textarea
              rows={5}
              value={docContent}
              onChange={(e) => setDocContent(e.target.value)}
              placeholder="Write the document content here..."
              className="font-mono text-[13px]"
              required
            />

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsAdding(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSaving || !docTitle.trim() || !docContent.trim()}
              >
                {isSaving ? <span>Saving...</span> : <span>Save Document</span>}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Documents List */}
      <div className="space-y-1">
        {docList.map((doc) => (
          <div
            key={doc.id}
            className="interactive-row p-3 flex items-start justify-between gap-4 group"
          >
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2.5">
                {getContextTypeIcon(doc.context_type)}
                <h4 className="text-[14px] font-medium text-theme-primary group-hover:text-brand-accent transition-colors truncate">
                  {doc.title}
                </h4>
                <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-mono shrink-0">
                  {doc.context_type.replace("_", " ")}
                </Badge>
              </div>
              <p className="text-[13px] text-theme-secondary leading-relaxed line-clamp-2">
                {doc.content}
              </p>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => handleDeleteDoc(doc.id)}
              className="hover:text-semantic-danger opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
              title="Delete document"
              aria-label="Delete document"
            >
              <Trash className="w-3.5 h-3.5" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Picks the icon for an AI context type. */
function getContextTypeIcon(type: string) {
  switch (type) {
    case "api_spec":
      return <Code className="w-4 h-4 text-brand-accent shrink-0" />;
    case "database_schema":
      return <Database className="w-4 h-4 text-semantic-success shrink-0" />;
    default:
      return <BookOpen className="w-4 h-4 text-semantic-warning shrink-0" />;
  }
}
