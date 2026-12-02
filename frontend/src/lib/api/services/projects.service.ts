import { downloadFileFromApi, fetcher } from "../client";
import { WorkspaceBackupRestoreResult } from "./workspace.service";
import {
  ProjectData,
  ProjectSummaryData,
  ProjectAssetsData,
  CreateProjectInput,
  UpdateProjectInput,
} from "../types";

/** Project endpoints: list/detail/board/overview/assets, resources and bulk import. */
export const projectsService = {
  getProjects: (params?: { status?: string; search?: string; pinned?: boolean }) => {
    const query = new URLSearchParams();
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    if (params?.pinned) query.set("pinned", "true");
    const qs = query.toString();
    return fetcher<ProjectSummaryData[]>(`/projects/summary${qs ? `?${qs}` : ""}`);
  },

  getProject: (id: string) => {
    return fetcher<ProjectData>(`/projects/${id}`);
  },

  getProjectBoard: (id: string) => {
    return fetcher<ProjectData>(`/projects/${id}/board`);
  },

  getProjectOverview: (id: string) => {
    return fetcher<ProjectData>(`/projects/${id}/overview`);
  },

  getProjectAssets: (id: string) => {
    return fetcher<ProjectAssetsData>(`/projects/${id}/assets`);
  },

  createProject: (data: CreateProjectInput) => {
    return fetcher<ProjectData>("/projects", {
      method: "POST",
      data,
    });
  },

  updateProject: (id: string, data: UpdateProjectInput) => {
    return fetcher<ProjectData>(`/projects/${id}`, {
      method: "PATCH",
      data,
    });
  },

  uploadResource: (id: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return fetcher<ProjectData>(`/projects/${id}/resources/upload`, {
      method: "POST",
      data: formData,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  deleteResource: (id: string, resourceId: string) => {
    return fetcher<ProjectData>(`/projects/${id}/resources/${resourceId}`, {
      method: "DELETE",
    });
  },

  uploadBanner: (id: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return fetcher<ProjectData>(`/projects/${id}/banner`, {
      method: "POST",
      data: formData,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },

  deleteBanner: (id: string) => {
    return fetcher<ProjectData>(`/projects/${id}/banner`, {
      method: "DELETE",
    });
  },

  deleteProject: (id: string) => {
    return fetcher<{ message: string }>(`/projects/${id}`, {
      method: "DELETE",
    });
  },

  getSuggestedTags: (projectId: string) => {
    return fetcher<string[]>(`/projects/${projectId}/suggested-tags`);
  },

  importProject: (data: unknown) => {
    return fetcher<{ project: ProjectData; counts: Record<string, number> }>("/projects/import", {
      method: "POST",
      data,
    });
  },

  importBoard: (id: string, data: unknown) => {
    return fetcher<{ counts: Record<string, number> }>(`/projects/${id}/import`, {
      method: "POST",
      data,
    });
  },

  downloadProjectBackupZip: (id: string, slug?: string) => {
    return downloadFileFromApi(`/projects/${id}/backup.zip`, `taskure-project-${slug || id}.zip`);
  },

  downloadProjectResourcesZip: (id: string, slug?: string) => {
    return downloadFileFromApi(`/projects/${id}/resources/archive.zip`, `taskure-resources-${slug || id}.zip`);
  },

  restoreProjectZip: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return fetcher<WorkspaceBackupRestoreResult>("/projects/restore", {
      method: "POST",
      data: formData,
      timeout: 120_000,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  },
};
