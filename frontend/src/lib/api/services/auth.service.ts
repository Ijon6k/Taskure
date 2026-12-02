import { apiClient } from "../client";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  role: "admin" | "member";
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
}

export interface AuthStatus {
  initialized: boolean;
  allow_signup: boolean;
}

export interface InviteResponse {
  token: string;
  role: string;
  expires_at: string;
}

export interface AuditLogEntry {
  id: string;
  actor_type: string;
  actor_id: string;
  action: string;
  target_type?: string;
  target_id?: string;
  details?: Record<string, unknown>;
  created_at: string;
}

export const authService = {
  getStatus: () =>
    apiClient.get<AuthStatus>("/auth/status").then((r) => r.data),

  setupAdmin: (data: { name: string; email: string; password: string }) =>
    apiClient.post<{ user: AuthUser }>("/auth/setup", data).then((r) => r.data),

  login: (data: { email: string; password: string }) =>
    apiClient.post<{ user: AuthUser }>("/auth/login", data).then((r) => r.data),

  logout: () => apiClient.post("/auth/logout").then((r) => r.data),

  register: (data: {
    name: string;
    email: string;
    password: string;
    invite_token?: string;
  }) =>
    apiClient.post<{ user: AuthUser }>("/auth/register", data).then((r) => r.data),

  me: () => apiClient.get<AuthUser>("/auth/me").then((r) => r.data),

  updateMe: (data: {
    name?: string;
    current_password?: string;
    new_password?: string;
  }) => apiClient.patch<AuthUser>("/auth/me", data).then((r) => r.data),

  // Admin endpoints
  listUsers: () =>
    apiClient.get<AuthUser[]>("/admin/users").then((r) => r.data),

  createUser: (data: {
    name: string;
    email: string;
    password: string;
    role?: "admin" | "member";
  }) => apiClient.post<AuthUser>("/admin/users", data).then((r) => r.data),

  updateUser: (
    id: string,
    data: {
      is_active?: boolean;
      role?: "admin" | "member";
      new_password?: string;
      revoke_sessions?: boolean;
    }
  ) => apiClient.patch<AuthUser>(`/admin/users/${id}`, data).then((r) => r.data),

  createInvite: (data?: { role?: "admin" | "member"; expires_hours?: number }) =>
    apiClient.post<InviteResponse>("/admin/invites", data || {}).then((r) => r.data),

  toggleSignup: (allow_signup: boolean) =>
    apiClient
      .patch<{ allow_signup: boolean }>("/admin/settings/signup", { allow_signup })
      .then((r) => r.data),

  listAuditLogs: (limit = 30) =>
    apiClient
      .get<AuditLogEntry[]>("/admin/audit-logs", { params: { limit } })
      .then((r) => r.data),
};

