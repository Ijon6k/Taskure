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

/** Workspace and focus endpoints. */
export const workspaceService = {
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
