"use client";

import { useState } from "react";
import {
  User,
  Palette,
  Sliders,
  HardDrive,
  Keyboard,
  DownloadSimple,
  UploadSimple,
  Kanban,
  FileText,
  Trash,
  Sparkle,
  Users,
  Check,
  CaretRight,
  ArrowCounterClockwise,
  Tag,
} from "@phosphor-icons/react";
import { CreateProjectModal } from "@/components/features/project/create-project-modal";
import { EditProjectModal } from "@/components/features/project/edit-project-modal";
import { useUIStore } from "@/store/use-ui-store";
import { ImportExportTagsModal } from "@/components/modals/import-export-tags-modal";
import { ImportExportWorkspaceModal } from "@/components/modals/import-export-workspace-modal";
import { ShortcutsModal } from "@/components/modals/shortcuts-modal";
import { GlobalTagsManager } from "@/components/features/settings/global-tags-manager";
import { useTheme } from "@/components/providers/theme-provider";
import { PageContainer } from "@/components/ui/page-container";
import { ThemePreviewCard } from "@/components/features/settings/theme-preview-card";
import { DeleteWorkspaceModal } from "@/components/modals/delete-workspace-modal";
import { AIProviderSettings } from "@/components/features/settings/ai-provider-settings";
import { TeamAccessSettings } from "@/components/features/settings/team-access-settings";
import { useAuth } from "@/components/providers/auth-provider";
import { authService } from "@/lib/api/services/auth.service";
import { useProjects, useSeedDemo } from "@/lib/api";
import { exportFullWorkspaceJSON, deleteAllWorkspaceData } from "@/lib/workspace-backup";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Spinner } from "@/components/ui/spinner";

const ACCENT_PRESETS = [
  { name: "Linear Indigo", hex: "#5e6ad2" },
  { name: "Soft Blue", hex: "#7F9CF5" },
  { name: "Lavender", hex: "#B794F6" },
  { name: "Emerald", hex: "#27a644" },
  { name: "Amber", hex: "#F6AD8A" },
  { name: "Rose", hex: "#F6A5C0" },
];

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const {
    theme: currentTheme,
    accentColor: currentAccent,
    defaultProjectView,
    setTheme,
    setAccentColor,
    setDefaultProjectView,
  } = useTheme();

  const { data: projects = [] } = useProjects();
  const seedDemoMutation = useSeedDemo();
  const { user, isAdmin, refreshUser, logout } = useAuth();

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const isEditProjectOpen = useUIStore((s) => s.isEditProjectOpen);
  const editingProject = useUIStore((s) => s.editingProject);
  const closeEditProject = useUIStore((s) => s.closeEditProject);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isTagsJsonModalOpen, setIsTagsJsonModalOpen] = useState(false);
  const [isWorkspaceBackupModalOpen, setIsWorkspaceBackupModalOpen] = useState(false);
  const [isDeleteWorkspaceModalOpen, setIsDeleteWorkspaceModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);

  const handleResetData = () => {
    seedDemoMutation.mutate(undefined, {
      onSuccess: () => toast.success("Workspace reset to demo data!"),
      onError: (err) => toast.error("Failed to reset demo data: " + err.message),
    });
  };

  const handleConfirmDeleteWorkspace = async () => {
    try {
      await deleteAllWorkspaceData();
      await queryClient.invalidateQueries();
      toast.success("All workspace data deleted!");
    } catch (err: unknown) {
      toast.error("Failed to delete workspace: " + (err as Error).message);
    }
  };

  const handleQuickExportWorkspace = async () => {
    try {
      await exportFullWorkspaceJSON();
      toast.success("Workspace backup downloaded!");
    } catch (err: unknown) {
      toast.error("Export failed: " + (err as Error).message);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await authService.updateMe({
        ...(profileName.trim() ? { name: profileName.trim() } : {}),
        ...(newPassword
          ? { current_password: currentPassword, new_password: newPassword }
          : {}),
      });
      await refreshUser();
      setIsEditingProfile(false);
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Profile updated");
    } catch (err) {
      toast.error((err as Error).message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="flex flex-col items-center">
        <PageContainer variant="default" className="!py-8 sm:!py-12 flex flex-col gap-6">
          {/* Page Header */}
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] sm:text-[30px] font-semibold text-foreground tracking-tight leading-tight">
              Settings
            </h1>
            <p className="text-[13.5px] text-muted-foreground max-w-[620px]">
              Manage your account, appearance, AI providers, tags, and workspace data.
            </p>
          </div>

          <Tabs defaultValue="account" className="w-full gap-6">
            <TabsList className="w-full sm:w-fit flex-wrap h-auto p-1 bg-surface-l1 border border-border">
              <TabsTrigger value="account">
                <User />
                <span>Account</span>
              </TabsTrigger>
              <TabsTrigger value="appearance">
                <Palette />
                <span>Appearance</span>
              </TabsTrigger>
              <TabsTrigger value="ai">
                <Sparkle />
                <span>AI Providers</span>
              </TabsTrigger>
              <TabsTrigger value="tags">
                <Tag />
                <span>Tags</span>
              </TabsTrigger>
              <TabsTrigger value="workspace">
                <HardDrive />
                <span>Workspace</span>
              </TabsTrigger>
              {isAdmin && (
                <TabsTrigger value="team">
                  <Users />
                  <span>Team &amp; Access</span>
                </TabsTrigger>
              )}
            </TabsList>

            {/* ── ACCOUNT & PREFERENCES ── */}
            <TabsContent value="account" className="flex flex-col gap-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-[15px]">
                    <User className="size-4 text-primary" />
                    <span>Profile</span>
                  </CardTitle>
                  <CardDescription>Your identity and password settings for this workspace.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="size-11 rounded-full bg-brand-accent-subtle flex items-center justify-center text-primary font-semibold text-[15px]">
                        {(user?.name || "U").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[15px] font-semibold text-foreground">
                            {user?.name || "User"}
                          </span>
                          <Badge variant={user?.role === "admin" ? "accent" : "secondary"} className="capitalize">
                            {user?.role || "member"}
                          </Badge>
                        </div>
                        <p className="text-[13px] text-muted-foreground">
                          {user?.email}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setProfileName(user?.name || "");
                          setIsEditingProfile(!isEditingProfile);
                        }}
                      >
                        {isEditingProfile ? "Cancel" : "Edit Profile / Password"}
                      </Button>
                      <Button type="button" variant="danger" size="sm" onClick={logout}>
                        Sign out
                      </Button>
                    </div>
                  </div>

                  {isEditingProfile && (
                    <form onSubmit={handleSaveProfile} className="pt-4 border-t border-border flex flex-col gap-3.5">
                      <FieldGroup className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Field>
                          <FieldLabel htmlFor="profile-name">Display name</FieldLabel>
                          <Input
                            id="profile-name"
                            type="text"
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            placeholder="Display name"
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="profile-curr-pass">Current password</FieldLabel>
                          <Input
                            id="profile-curr-pass"
                            type="password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Required to change password"
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="profile-new-pass">New password</FieldLabel>
                          <Input
                            id="profile-new-pass"
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Min 8 characters"
                          />
                        </Field>
                      </FieldGroup>
                      <div>
                        <Button type="submit" size="sm" disabled={savingProfile}>
                          {savingProfile && <Spinner data-icon="inline-start" />}
                          <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-[15px]">
                    <Sliders className="size-4 text-primary" />
                    <span>Preferences</span>
                  </CardTitle>
                  <CardDescription>Customize project navigation defaults and hotkeys.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-surface-l2">
                    <div className="flex flex-col gap-0.5">
                      <div className="text-[14px] font-medium text-foreground">Default Project View</div>
                      <p className="text-[12.5px] text-muted-foreground">
                        Choose which view opens when clicking a project in navigation or dashboard.
                      </p>
                    </div>

                    <ToggleGroup
                      type="single"
                      value={defaultProjectView}
                      onValueChange={(val) => {
                        if (val === "board" || val === "overview") setDefaultProjectView(val);
                      }}
                      className="bg-surface-l3 p-1 rounded-md border border-border shrink-0"
                    >
                      <ToggleGroupItem
                        value="board"
                        size="sm"
                        className="gap-1.5 text-[12.5px] data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                      >
                        <Kanban />
                        <span>Kanban Board</span>
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="overview"
                        size="sm"
                        className="gap-1.5 text-[12.5px] data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                      >
                        <FileText />
                        <span>Project Overview</span>
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsShortcutsModalOpen(true)}
                    className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-surface-l2 hover:bg-surface-hover transition-colors cursor-pointer group text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
                  >
                    <div className="flex items-center gap-3">
                      <Keyboard className="size-4 text-primary" />
                      <div className="flex flex-col gap-0.5">
                        <div className="text-[14px] font-medium text-foreground">Keyboard shortcuts guide</div>
                        <p className="text-[12.5px] text-muted-foreground">View fast navigation hotkeys.</p>
                      </div>
                    </div>
                    <CaretRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── APPEARANCE ── */}
            <TabsContent value="appearance" className="flex flex-col gap-5">
              <Card>
                <CardHeader>
                  <CardTitle className="text-[15px]">Surface Theme</CardTitle>
                  <CardDescription>
                    Choose the surface palette used across boards, notebooks, and panels.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <ThemePreviewCard
                      mode="graphite"
                      title="Graphite"
                      subtitle="Charcoal hairline surfaces"
                      badge="Default"
                      isSelected={currentTheme === "graphite"}
                      onSelect={() => setTheme("graphite")}
                      accentColor={currentAccent}
                    />

                    <ThemePreviewCard
                      mode="dark"
                      title="OLED Black"
                      subtitle="Deep pitch black"
                      isSelected={currentTheme === "dark"}
                      onSelect={() => setTheme("dark")}
                      accentColor={currentAccent}
                    />

                    <ThemePreviewCard
                      mode="light"
                      title="Light"
                      subtitle="Warm paper off-white"
                      isSelected={currentTheme === "light"}
                      onSelect={() => setTheme("light")}
                      accentColor={currentAccent}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[15px]">Accent Color</CardTitle>
                  <CardDescription>
                    Applies to primary actions, active focus indicators, progress bars, and highlights.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 py-1 overflow-x-auto">
                    {ACCENT_PRESETS.map((acc) => {
                      const isSelected = currentAccent.toLowerCase() === acc.hex.toLowerCase();
                      return (
                        <button
                          key={acc.hex}
                          type="button"
                          onClick={() => setAccentColor(acc.hex)}
                          className={`size-8 rounded-full flex items-center justify-center transition-transform cursor-pointer shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                            isSelected ? "scale-110" : "hover:scale-105 opacity-80 hover:opacity-100"
                          }`}
                          style={{
                            backgroundColor: acc.hex,
                            boxShadow: isSelected ? `0 0 0 2px var(--surface-l3), 0 0 0 4px ${acc.hex}` : undefined,
                          }}
                          title={acc.name}
                          aria-label={`Select accent color ${acc.name}`}
                        >
                          {isSelected && <Check weight="bold" className="size-3.5 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── AI PROVIDERS ── */}
            <TabsContent value="ai">
              <AIProviderSettings />
            </TabsContent>

            {/* ── WORKSPACE TAG LIBRARY ── */}
            <TabsContent value="tags">
              <GlobalTagsManager onOpenJsonModal={() => setIsTagsJsonModalOpen(true)} />
            </TabsContent>

            {/* ── WORKSPACE, BACKUP & DIAGNOSTICS ── */}
            <TabsContent value="workspace" className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Card className="py-4">
                  <CardContent className="px-4 flex flex-col gap-1">
                    <div className="text-[11px] font-mono text-muted-foreground uppercase">Workspace Name</div>
                    <div className="text-[15px] font-semibold text-foreground">Taskure</div>
                  </CardContent>
                </Card>

                <Card className="py-4">
                  <CardContent className="px-4 flex flex-col gap-1">
                    <div className="text-[11px] font-mono text-muted-foreground uppercase">Active Projects</div>
                    <div className="text-[15px] font-semibold text-foreground">{projects.length} Projects</div>
                  </CardContent>
                </Card>

                <Card className="py-4">
                  <CardContent className="px-4 flex flex-col gap-1">
                    <div className="text-[11px] font-mono text-muted-foreground uppercase">Storage Engine</div>
                    <div className="text-[15px] font-semibold text-foreground flex items-center gap-1.5">
                      <HardDrive className="size-4 text-primary" />
                      <span>PostgreSQL + SeaweedFS S3</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[15px]">Full Workspace Backup</CardTitle>
                  <CardDescription>
                    Backup all projects, columns, task cards, descriptions, checklists, and global tags in a single portable JSON file.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-2.5">
                  <Button type="button" size="sm" onClick={handleQuickExportWorkspace}>
                    <DownloadSimple data-icon="inline-start" />
                    <span>Export Full Workspace (JSON)</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsWorkspaceBackupModalOpen(true)}
                  >
                    <UploadSimple data-icon="inline-start" className="text-primary" />
                    <span>Restore Workspace Backup</span>
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[15px]">Advanced &amp; Danger Zone</CardTitle>
                  <CardDescription>Reset demo fixtures or permanently erase workspace data.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {isAdmin && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-surface-l2">
                      <div className="flex flex-col gap-0.5">
                        <div className="text-[14px] font-medium text-foreground">Reset workspace to demo state</div>
                        <p className="text-[12.5px] text-muted-foreground">
                          Restore default demo projects, columns, tasks, and tags.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleResetData}
                        disabled={seedDemoMutation.isPending}
                        className="shrink-0"
                      >
                        {seedDemoMutation.isPending ? <Spinner data-icon="inline-start" /> : <ArrowCounterClockwise data-icon="inline-start" className="text-primary" />}
                        <span>{seedDemoMutation.isPending ? "Resetting..." : "Reset Data"}</span>
                      </Button>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-destructive/25 bg-destructive/5">
                    <div className="flex flex-col gap-0.5">
                      <div className="text-[14px] font-medium text-destructive">Delete all workspace data</div>
                      <p className="text-[12.5px] text-muted-foreground">
                        Permanently wipe all projects, columns, task cards, and custom tags.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => setIsDeleteWorkspaceModalOpen(true)}
                      className="shrink-0"
                    >
                      <Trash data-icon="inline-start" />
                      <span>Delete All Data</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── TEAM & ACCESS (ADMIN ONLY) ── */}
            {isAdmin && (
              <TabsContent value="team">
                <TeamAccessSettings />
              </TabsContent>
            )}
          </Tabs>
        </PageContainer>
      </div>

      {/* Modals */}
      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {}}
      />

      <ImportExportTagsModal
        isOpen={isTagsJsonModalOpen}
        onClose={() => setIsTagsJsonModalOpen(false)}
        onSuccess={() => {}}
      />

      <ImportExportWorkspaceModal
        isOpen={isWorkspaceBackupModalOpen}
        onClose={() => setIsWorkspaceBackupModalOpen(false)}
      />

      <DeleteWorkspaceModal
        isOpen={isDeleteWorkspaceModalOpen}
        onClose={() => setIsDeleteWorkspaceModalOpen(false)}
        onConfirmDelete={handleConfirmDeleteWorkspace}
      />

      <ShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      <EditProjectModal
        isOpen={isEditProjectOpen}
        project={editingProject}
        onClose={closeEditProject}
      />
    </main>
  );
}
