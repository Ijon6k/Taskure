"use client";

import { FilePlus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

/**
 * Empty state shown when a project has no notebook page (or all were deleted).
 * Single CTA to create the first page — keeps the cold start to one click.
 */

interface NotebookEditorEmptyProps {
  onCreate: () => void;
}

export function NotebookEditorEmpty({ onCreate }: NotebookEditorEmptyProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
      <span className="text-xs font-medium text-theme-tertiary">
        Empty Notebook
      </span>
      <h3 className="text-2xl font-medium tracking-tight text-theme-primary">
        Start a new page
      </h3>
      <p className="text-[13px] text-theme-secondary max-w-sm">
        Write notes, specs, and checklists in Markdown.
      </p>
      <Button type="button" variant="primary" size="md" onClick={onCreate}>
        <FilePlus className="w-4 h-4" />
        <span>New page</span>
      </Button>
    </div>
  );
}