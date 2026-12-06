"use client";

import { useState } from "react";
import {
  FileCode,
  Plus,
  Sparkle,
  BookOpen,
  Database,
  Code,
  Trash,
  CheckCircle,
} from "@phosphor-icons/react";
import { ProjectContextData } from "@/lib/api";
import { PageContainer } from "@/components/ui/page-container";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

interface ProjectContextTabProps {
  projectId: string;
  contexts?: ProjectContextData[];
  onAddContext?: (title: string, type: string, content: string) => void;
}

export function ProjectContextTab({
  projectId,
  contexts = [],
  onAddContext,
}: ProjectContextTabProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState("api_spec");
  const [docContent, setDocContent] = useState("");
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexedSuccess, setIndexedSuccess] = useState(false);

  const initialDocs: ProjectContextData[] = contexts.length > 0
    ? contexts
    : [
        {
          id: "ctx-1",
          title: "v2 REST API & OAuth 2.1 Specification",
          content: "Comprehensive OpenAPI 3.1 specification for v2 endpoints including PKCE authorization, rate limiting (100 req/min), and cursor-based pagination.",
          context_type: "api_spec",
          project_id: projectId,
          created_at: new Date().toISOString(),
        },
        {
          id: "ctx-2",
          title: "PostgreSQL & PgVector Schema Architecture",
          content: "Database schema tables for Workspaces, Projects, Columns, Tasks, ChecklistItems, Labels, and Context embeddings with HNSW vector indexing.",
          context_type: "database_schema",
          project_id: projectId,
          created_at: new Date().toISOString(),
        },
      ];

  const [docList, setDocList] = useState<ProjectContextData[]>(initialDocs);

  const handleCreateDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;

    setIsIndexing(true);
    setTimeout(() => {
      const newDoc: ProjectContextData = {
        id: "ctx-" + Date.now(),
        title: docTitle.trim(),
        content: docContent.trim(),
        context_type: docType,
        project_id: projectId,
        created_at: new Date().toISOString(),
      };

      setDocList([newDoc, ...docList]);
      if (onAddContext) onAddContext(docTitle.trim(), docType, docContent.trim());

      setDocTitle("");
      setDocContent("");
      setIsAdding(false);
      setIsIndexing(false);
      setIndexedSuccess(true);
      setTimeout(() => setIndexedSuccess(false), 3000);
    }, 800);
  };

  const handleDeleteDoc = (id: string) => {
    setDocList(docList.filter((d) => d.id !== id));
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "api_spec":
        return <Code className="w-4 h-4 text-brand-accent" />;
      case "database_schema":
        return <Database className="w-4 h-4 text-semantic-success" />;
      default:
        return <BookOpen className="w-4 h-4 text-semantic-warning" />;
    }
  };

  return (
    <div className="flex-1 overflow-y-auto flex flex-col items-center">
      <PageContainer variant="default">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-md bg-brand-accent-subtle flex items-center justify-center">
              <Sparkle className="size-4 text-primary" />
            </div>
            <div>
              <h2 className="text-base font-medium text-foreground">AI Context</h2>
              <p className="text-xs text-muted-foreground">
                Reference docs and specs available to the AI assistant.
              </p>
            </div>
          </div>

          <Button type="button" size="sm" onClick={() => setIsAdding(!isAdding)}>
            <Plus data-icon="inline-start" />
            <span>Add Context</span>
          </Button>
        </div>

        {indexedSuccess && (
          <Alert className="border-semantic-success/30 bg-semantic-success-subtle text-semantic-success">
            <CheckCircle />
            <AlertDescription className="text-semantic-success">
              Document saved to AI context.
            </AlertDescription>
          </Alert>
        )}

        {isAdding && (
          <Card className="p-4 bg-surface-l3 border-border gap-4 shadow-none">
            <form onSubmit={handleCreateDoc} className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <FileCode className="size-4 text-primary" />
                <span className="text-sm font-medium text-foreground">Add knowledge context document</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <Input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Document title..."
                    required
                  />
                </div>
                <div>
                  <Select value={docType} onValueChange={setDocType}>
                    <SelectTrigger className="w-full h-9">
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
                <Button type="button" variant="ghost" size="sm" onClick={() => setIsAdding(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isIndexing || !docTitle.trim() || !docContent.trim()}
                >
                  <Sparkle data-icon="inline-start" />
                  <span>{isIndexing ? "Saving..." : "Save Context"}</span>
                </Button>
              </div>
            </form>
          </Card>
        )}

        <Separator />

        <div className="flex flex-col gap-2">
          <p className="section-title">Indexed documents ({docList.length})</p>

          <div className="flex flex-col gap-1">
            {docList.map((doc) => (
              <div
                key={doc.id}
                className="flex items-start justify-between gap-3 px-3 py-3 rounded-md hover:bg-surface-hover transition-colors group"
              >
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2.5">
                    {getTypeIcon(doc.context_type)}
                    <h4 className="text-[14px] font-medium text-foreground group-hover:text-primary transition-colors truncate">
                      {doc.title}
                    </h4>
                    <Badge variant="secondary" className="text-[10px] uppercase tracking-wider shrink-0">
                      {doc.context_type.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-[12px] text-muted-foreground leading-relaxed line-clamp-2">
                    {doc.content}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => handleDeleteDoc(doc.id)}
                  className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 shrink-0"
                  title="Delete document"
                >
                  <Trash />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
