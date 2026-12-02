import { downloadFileFromApi, fetcher } from "../client";
import { FocusResponse } from "../types";

export interface WorkspaceBackupRestoreResult {
  projects_restored: number;
  tasks_restored: number;
  notebooks_restored: number;
  resources_restored: number;
  project_ids?: string[];
}

export interface WorkspaceDetails {
  id: string;
  name: string;
  description?: string;
  settings?: Record<string, unknown>;
}

export interface SystemVersionInfo {
  version: string;
  image_tag: string;
  commit_sha: string;
  display_version: string;
  repository: string;
  latest_version?: string;
  release_url?: string;
  update_available: boolean;
  checked: boolean;
  check_error?: string;
}

/** Workspace and focus endpoints. */
export const workspaceService = {
  getSystemVersion: (check = false, refresh = false) => {
    const params = new URLSearchParams();
    if (check) params.set("check", "true");
    if (refresh) params.set("refresh", "1");
    const qs = params.toString();
    return fetcher<SystemVersionInfo>(`/system/version${qs ? `?${qs}` : ""}`);
  },

  getDefaultWorkspace: () => {
    return fetcher<WorkspaceDetails>("/workspaces/default");
  },

  updateWorkspaceSettings: (settings: Record<string, unknown>) => {
    return fetcher<{ message: string }>("/workspaces/default", {
      method: "PATCH",
      data: { settings },
    });
  },

  downloadWorkspaceBackupZip: () => {
    return downloadFileFromApi("/workspaces/default/backup.zip", "taskure-workspace-backup.zip");
  },

  restoreWorkspaceZip: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return fetcher<WorkspaceBackupRestoreResult>("/workspaces/default/restore", {
      method: "POST",
      data: formData,
      timeout: 120_000,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  getFocusTask: () => {
    const tzOffsetMinutes = -new Date().getTimezoneOffset();
    return fetcher<FocusResponse>(`/focus?tz_offset_minutes=${tzOffsetMinutes}`);
  },
};
