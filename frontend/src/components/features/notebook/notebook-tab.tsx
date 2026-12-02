"use client";

import { useState } from "react";
import { CaretLeft, CaretRight, ListDashes } from "@phosphor-icons/react";
import {
  useCreateNotebookPage,
  useDeleteNotebookPage,
  useNotebookPage,
  useNotebookPages,
  useUpdateNotebookPage,
} from "@/lib/api/queries/use-notebook";
import { NotebookPageList } from "./notebook-page-list";
import { NotebookEditor } from "./notebook-editor";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

interface NotebookTabProps {
  projectId: string;
}

/** Notebook tab: pages rail + document editor, seamless with the viewport and collapsible. */
export function NotebookTab({ projectId }: NotebookTabProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [railOpen, setRailOpen] = useState(false);

  const { data: pages = [], isLoading: pagesLoading } = useNotebookPages(projectId);
  // Fall back to the first page when nothing is selected yet (or the selected
  // one was deleted) — derived state, no sync effect needed.
  const activeId = selectedId ?? pages[0]?.id ?? null;
  const { data: page } = useNotebookPage(activeId ?? "");
  const { mutate: createPage, isPending: creating } = useCreateNotebookPage(projectId);
  const { mutate: updatePage } = useUpdateNotebookPage(projectId);
  const { mutate: deletePage } = useDeleteNotebookPage(projectId);

  const handleCreate = () => {
    createPage(
      {},
      {
        onSuccess: (created) => {
          setSelectedId(created.id);
          setRailOpen(false);
        },
      }
    );
  };

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setRailOpen(false);
  };

  const handleTogglePin = (id: string, isPinned: boolean) => {
    updatePage({ id, data: { is_pinned: isPinned } });
  };

  const handleDeletePage = (id: string) => {
    deletePage(id, {
      onSuccess: () => {
        if (selectedId === id) setSelectedId(null);
      },
    });
  };

  const editorLoading = pagesLoading || (activeId != null && !page);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Mobile rail trigger */}
      <div className="md:hidden flex items-center justify-between px-3 py-2 shrink-0">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setRailOpen(true)}
          className="rounded-full"
        >
          <ListDashes className="w-3.5 h-3.5" />
          <span>Pages</span>
          <Badge variant="accent" className="px-1.5 py-0 text-[10px] rounded-full font-mono">
            {pages.length}
          </Badge>
        </Button>
        <span className="truncate text-[13px] font-medium text-theme-secondary">
          {page?.title ?? (pagesLoading ? "Loading…" : "")}
        </span>
      </div>

      {/* Body: rail + editor */}
      <div className="flex flex-1 min-h-0">
        {collapsed ? (
          /* Retracted: a slim seam to pull the pages back in. */
          <div className="hidden md:flex flex-col items-center pt-4 w-8 shrink-0">
            <Button
              type="button"
              variant="primary"
              size="icon-xs"
              title="Show pages"
              aria-label="Show pages"
              onClick={() => setCollapsed(false)}
              className="w-7 h-7"
            >
              <CaretRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : (
          <div className="relative hidden md:block shrink-0">
            <NotebookPageList
              pages={pages}
              selectedId={activeId}
              onSelect={handleSelect}
              onCreate={handleCreate}
              onTogglePin={handleTogglePin}
              isCreating={creating}
              loading={pagesLoading}
              className="flex h-full"
            />
            {/* Seam handle: half on the rail, half on the editor — one control, no bar. */}
            <Button
              type="button"
              variant="primary"
              size="icon-xs"
              title="Hide pages"
              aria-label="Hide pages"
              onClick={() => setCollapsed(true)}
              className="absolute top-1/2 -right-3.5 -translate-y-1/2 w-7 h-7 rounded-full"
            >
              <CaretLeft className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        <NotebookEditor
          key={activeId ?? "none"}
          projectId={projectId}
          page={page}
          onCreatePage={handleCreate}
          onDeletePage={handleDeletePage}
          loading={editorLoading}
        />
      </div>

      {/* Mobile rail drawer */}
      <Sheet open={railOpen} onOpenChange={setRailOpen}>
        <SheetContent side="left" className="w-72 p-0 bg-theme-surface border-theme-subtle">
          <SheetTitle className="sr-only">Notebook Pages</SheetTitle>
          <NotebookPageList
            pages={pages}
            selectedId={activeId}
            onSelect={handleSelect}
            onCreate={handleCreate}
            onTogglePin={handleTogglePin}
            isCreating={creating}
            loading={pagesLoading}
            className="h-full w-full flex pt-8"
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
