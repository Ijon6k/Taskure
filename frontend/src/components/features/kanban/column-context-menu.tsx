"use client";

import { useState, useCallback, useEffect } from "react";
import {
  DotsThree,
  PencilSimple,
  Copy,
  Trash,
  Palette,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
} from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker";
import { TAG_COLOR_PALETTE } from "@/lib/tags";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateFocusQueries } from "@/lib/api/queries/use-workspace";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface ColumnContextMenuProps {
  columnId: string;
  columnName: string;
  columnColor: string;
  columnBehavior?: "active" | "completed";
  projectId: string;
  onRefreshProject: () => void;
  onRenameTrigger: () => void;
  canMoveLeft?: boolean;
  canMoveRight?: boolean;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
}

export function ColumnContextMenu({
  columnId,
  columnName,
  columnColor,
  columnBehavior = "active",
  projectId,
  onRefreshProject,
  onRenameTrigger,
  canMoveLeft = false,
  canMoveRight = false,
  onMoveLeft,
  onMoveRight,
}: ColumnContextMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileColorOpen, setMobileColorOpen] = useState(false);
  const [columnToDelete, setColumnToDelete] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    setIsMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const handleColorChange = useCallback(
    async (color: string) => {
      if (color === columnColor) return;
      try {
        await api.updateColumn(columnId, { color });
        onRefreshProject();
      } catch {
        toast.error("Failed to update column color");
      }
      setMobileColorOpen(false);
    },
    [columnId, columnColor, onRefreshProject]
  );

  const queryClient = useQueryClient();

  const handleToggleBehavior = useCallback(async () => {
    const isCompleted = columnBehavior === "completed";
    const nextBehavior = isCompleted ? "active" : "completed";
    try {
      await api.updateColumn(columnId, { behavior: nextBehavior });
      invalidateFocusQueries(queryClient);
      toast.success(
        nextBehavior === "completed" ? "Column marked as finished." : "Column marked as active."
      );
      onRefreshProject();
    } catch {
      toast.error("Failed to update column behavior");
    }
  }, [columnId, columnBehavior, onRefreshProject, queryClient]);

  const handleDuplicate = useCallback(async () => {
    try {
      await api.createColumn(projectId, {
        name: columnName + " (copy)",
        color: columnColor,
        behavior: columnBehavior,
      });
      onRefreshProject();
    } catch {
      toast.error("Failed to duplicate column");
    }
  }, [columnName, columnColor, columnBehavior, projectId, onRefreshProject]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!columnToDelete) return;
    try {
      await api.deleteColumn(columnToDelete);
      setColumnToDelete(null);
      onRefreshProject();
    } catch {
      toast.error("Failed to delete column");
    }
  }, [columnToDelete, onRefreshProject]);

  const isCompleted = columnBehavior === "completed";

  if (isMobile) {
    return (
      <>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={() => setMenuOpen(true)}
          title="Column menu"
        >
          <DotsThree weight="bold" />
        </Button>

        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            className="rounded-t-xl border-t border-border bg-surface-l1 p-2"
          >
            <SheetTitle className="sr-only">{columnName} options</SheetTitle>
            {mobileColorOpen ? (
              <div className="p-2 flex flex-col gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setMobileColorOpen(false)}
                  className="w-fit"
                >
                  <ArrowLeft />
                  <span>Back</span>
                </Button>
                <ColorSwatchPicker
                  selectedColor={columnColor}
                  onSelect={handleColorChange}
                  colors={TAG_COLOR_PALETTE}
                  label=""
                />
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                {canMoveLeft && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="justify-start gap-3 h-10"
                    onClick={() => {
                      onMoveLeft?.();
                      setMenuOpen(false);
                    }}
                  >
                    <ArrowLeft className="text-primary" />
                    <span>Move Left</span>
                  </Button>
                )}
                {canMoveRight && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="justify-start gap-3 h-10"
                    onClick={() => {
                      onMoveRight?.();
                      setMenuOpen(false);
                    }}
                  >
                    <ArrowRight className="text-primary" />
                    <span>Move Right</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  className="justify-start gap-3 h-10"
                  onClick={() => {
                    onRenameTrigger();
                    setMenuOpen(false);
                  }}
                >
                  <PencilSimple />
                  <span>Rename</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="justify-start gap-3 h-10"
                  onClick={() => setMobileColorOpen(true)}
                >
                  <Palette />
                  <span>Color</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="justify-start gap-3 h-10"
                  onClick={() => {
                    handleDuplicate();
                    setMenuOpen(false);
                  }}
                >
                  <Copy />
                  <span>Duplicate Column</span>
                </Button>

                <Separator className="my-1" />

                <Button
                  type="button"
                  variant="ghost"
                  className="justify-start gap-3 h-10"
                  onClick={() => {
                    handleToggleBehavior();
                    setMenuOpen(false);
                  }}
                >
                  <CheckCircle className={isCompleted ? "text-primary" : "text-muted-foreground"} />
                  <span>{isCompleted ? "Mark as active column" : "Mark as finished column"}</span>
                </Button>

                <Separator className="my-1" />

                <Button
                  type="button"
                  variant="ghost"
                  className="justify-start gap-3 h-10 text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => {
                    setColumnToDelete(columnId);
                    setMenuOpen(false);
                  }}
                >
                  <Trash />
                  <span>Delete Column</span>
                </Button>
              </div>
            )}
          </SheetContent>
        </Sheet>

        <ConfirmModal
          isOpen={columnToDelete !== null}
          title="Delete Column"
          description={`Delete "${columnName}" and all its tasks? This action cannot be undone.`}
          confirmLabel="Delete"
          isDanger
          onConfirm={handleDeleteConfirm}
          onClose={() => setColumnToDelete(null)}
        />
      </>
    );
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-xs" title="Column menu">
            <DotsThree weight="bold" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" sideOffset={4} align="end">
          <DropdownMenuGroup>
            {canMoveLeft && (
              <DropdownMenuItem onSelect={() => onMoveLeft?.()} className="text-xs">
                <ArrowLeft className="text-primary" />
                <span>Move Left</span>
              </DropdownMenuItem>
            )}
            {canMoveRight && (
              <DropdownMenuItem onSelect={() => onMoveRight?.()} className="text-xs">
                <ArrowRight className="text-primary" />
                <span>Move Right</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>

          {(canMoveLeft || canMoveRight) && <DropdownMenuSeparator />}

          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => onRenameTrigger()} className="text-xs">
              <PencilSimple />
              <span>Rename</span>
            </DropdownMenuItem>

            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="text-xs">
                <Palette />
                <span>Color</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="p-2" sideOffset={8}>
                <ColorSwatchPicker
                  selectedColor={columnColor}
                  onSelect={(color) => {
                    handleColorChange(color);
                    setMenuOpen(false);
                  }}
                  colors={TAG_COLOR_PALETTE}
                  label=""
                />
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <DropdownMenuItem onSelect={() => handleDuplicate()} className="text-xs">
              <Copy />
              <span>Duplicate Column</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                handleToggleBehavior();
              }}
              className="text-xs"
            >
              <CheckCircle className={isCompleted ? "text-primary" : "text-muted-foreground"} />
              <span>{isCompleted ? "Mark as active column" : "Mark as finished column"}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setColumnToDelete(columnId)}
            className="text-xs"
          >
            <Trash />
            <span>Delete Column</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmModal
        isOpen={columnToDelete !== null}
        title="Delete Column"
        description={`Delete "${columnName}" and all its tasks? This action cannot be undone.`}
        confirmLabel="Delete"
        isDanger
        onConfirm={handleDeleteConfirm}
        onClose={() => setColumnToDelete(null)}
      />
    </>
  );
}
