"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FolderPlus, ArrowRight, FileCode } from "@phosphor-icons/react";
import { useCreateProject, ProjectData } from "@/lib/api";
import { createProjectSchema, CreateProjectSchema } from "@/lib/validations";
import { ImportJsonModal } from "./import-json-modal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { ColorSwatchPicker } from "@/components/ui/color-swatch-picker";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (newProj: ProjectData) => void;
}

const PROJECT_ACCENT_COLORS = [
  "#5e6ad2",
  "#7F9CF5",
  "#B794F6",
  "#27a644",
  "#F6AD8A",
  "#F6A5C0",
];

export function CreateProjectModal({ isOpen, onClose, onSuccess }: CreateProjectModalProps) {
  const [isImportJsonOpen, setIsImportJsonOpen] = useState(false);
  const createProjectMutation = useCreateProject();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateProjectSchema>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: "",
      description: "",
      color: "#5e6ad2",
      icon: "📌",
      status: "active",
    },
  });

  const selectedColor = watch("color");
  const iconValue = watch("icon");

  const onSubmit = (data: CreateProjectSchema) => {
    createProjectMutation.mutate(
      {
        name: data.name,
        description: data.description || "",
        color: data.color,
        icon: data.icon,
        status: data.status,
        template: data.template || undefined,
      },
      {
        onSuccess: (created) => {
          toast.success(`Project "${created.name}" created!`);
          if (onSuccess) onSuccess(created);
          reset();
          onClose();
        },
        onError: (err) => {
          toast.error("Failed to create project: " + err.message);
        },
      }
    );
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-[460px] bg-surface-l5 border-border-strong">
          <DialogHeader>
            <DialogTitle className="text-[18px]">New project</DialogTitle>
            <DialogDescription>
              Start fresh or bring in a board from JSON.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
            <Field data-invalid={errors.name?.message ? true : undefined}>
              <FieldLabel className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Project Name *
              </FieldLabel>
              <div className="flex items-center gap-2 bg-surface-l3 border border-border focus-within:border-ring/70 focus-within:ring-2 focus-within:ring-ring/30 rounded-md px-3 py-1 transition-colors">
                <input
                  type="text"
                  value={iconValue}
                  onChange={(e) => setValue("icon", e.target.value)}
                  maxLength={4}
                  className="w-7 text-center bg-transparent text-[17px] outline-none shrink-0"
                  title="Project icon / emoji"
                />
                <span className="w-px h-5 bg-border shrink-0" />
                <input
                  type="text"
                  autoFocus
                  {...register("name")}
                  placeholder="e.g. Mobile App Redesign"
                  className="flex-1 bg-transparent text-[14px] font-medium text-foreground placeholder:text-muted-foreground outline-none py-1.5"
                />
              </div>
              {errors.name?.message && <FieldError>{errors.name.message}</FieldError>}
            </Field>

            <ColorSwatchPicker
              label="Accent"
              selectedColor={selectedColor}
              colors={PROJECT_ACCENT_COLORS}
              onSelect={(color) => setValue("color", color)}
            />

            <div className="flex flex-col gap-2">
              <FieldLabel className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Board Template
              </FieldLabel>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Card
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (createProjectMutation.isPending) return;
                    setValue("template", "kanban");
                    handleSubmit(onSubmit)();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (!createProjectMutation.isPending) {
                        setValue("template", "kanban");
                        handleSubmit(onSubmit)();
                      }
                    }
                  }}
                  className="p-3 bg-surface-l4 hover:bg-surface-hover border-border hover:border-border-strong gap-1 shadow-none cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/35 transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                    <FolderPlus className="size-3.5 text-primary" />
                    <span>Standard</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    Todo, In Progress, Done columns.
                  </p>
                </Card>

                <Card
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (createProjectMutation.isPending) return;
                    setValue("template", "blank");
                    handleSubmit(onSubmit)();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (!createProjectMutation.isPending) {
                        setValue("template", "blank");
                        handleSubmit(onSubmit)();
                      }
                    }
                  }}
                  className="p-3 bg-surface-l4 hover:bg-surface-hover border-border hover:border-border-strong gap-1 shadow-none cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/35 transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                    <FolderPlus className="size-3.5 text-muted-foreground" />
                    <span>From Blank</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    Empty board with 0 columns.
                  </p>
                </Card>

                <Card
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsImportJsonOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setIsImportJsonOpen(true);
                    }
                  }}
                  className="p-3 bg-surface-l4 hover:bg-surface-hover border-border hover:border-border-strong gap-1 shadow-none cursor-pointer group outline-none focus-visible:ring-2 focus-visible:ring-ring/35 transition-colors"
                >
                  <div className="flex items-center justify-between text-[13px] font-medium text-foreground">
                    <div className="flex items-center gap-1.5">
                      <FileCode className="size-3.5 text-primary" />
                      <span>From JSON</span>
                    </div>
                    <ArrowRight className="size-3 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    Paste or upload board JSON.
                  </p>
                </Card>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ImportJsonModal
        isOpen={isImportJsonOpen}
        onClose={() => setIsImportJsonOpen(false)}
        mode="create"
        onSuccess={(created) => {
          if (onSuccess) onSuccess(created);
          onClose();
        }}
      />
    </>
  );
}
