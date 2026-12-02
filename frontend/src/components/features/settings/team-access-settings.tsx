"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Users,
  Link2,
  Copy,
  Check,
  UserPlus,
  Shield,
  ShieldOff,
  KeyRound,
  History,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import {
  authService,
  type AuthUser,
  type AuditLogEntry,
} from "@/lib/api/services/auth.service";
import { useAuth } from "@/components/providers/auth-provider";

export function TeamAccessSettings() {
  const { user: currentUser, isAdmin } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [allowSignup, setAllowSignup] = useState(false);
  const [loading, setLoading] = useState(true);

  const [inviteUrl, setInviteUrl] = useState("");
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [creatingInvite, setCreatingInvite] = useState(false);

  const [isAddingMember, setIsAddingMember] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"member" | "admin">("member");
  const [creatingUser, setCreatingUser] = useState(false);

  const [showAudit, setShowAudit] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [userList, status] = await Promise.all([
        authService.listUsers(),
        authService.getStatus(),
      ]);
      setUsers(userList);
      setAllowSignup(status.allow_signup);
    } catch {
      toast.error("Failed to load team members");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!isAdmin) return null;

  const handleGenerateInvite = async () => {
    setCreatingInvite(true);
    try {
      const res = await authService.createInvite({ role: "member", expires_hours: 168 });
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const fullUrl = `${origin}/register?invite=${res.token}`;
      setInviteUrl(fullUrl);
      toast.success("One-time invite link generated (valid 7 days)");
    } catch (err) {
      toast.error((err as Error).message || "Failed to generate invite");
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
    toast.success("Invite link copied");
  };

  const handleToggleSignup = async () => {
    try {
      const res = await authService.toggleSignup(!allowSignup);
      setAllowSignup(res.allow_signup);
      toast.success(
        res.allow_signup ? "Public registration enabled" : "Public registration disabled (invite-only)"
      );
    } catch (err) {
      toast.error((err as Error).message || "Failed to update signup setting");
    }
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    try {
      await authService.createUser({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
      });
      toast.success(`Member "${newName}" created`);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("member");
      setIsAddingMember(false);
      loadData();
    } catch (err) {
      toast.error((err as Error).message || "Failed to create member");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleActive = async (target: AuthUser) => {
    try {
      await authService.updateUser(target.id, { is_active: !target.is_active });
      toast.success(target.is_active ? "Member deactivated" : "Member activated");
      loadData();
    } catch (err) {
      toast.error((err as Error).message || "Failed to update user");
    }
  };

  const handleToggleRole = async (target: AuthUser) => {
    const nextRole = target.role === "admin" ? "member" : "admin";
    try {
      await authService.updateUser(target.id, { role: nextRole });
      toast.success(`Role updated to ${nextRole}`);
      loadData();
    } catch (err) {
      toast.error((err as Error).message || "Failed to update role");
    }
  };

  const handleRevokeSessions = async (target: AuthUser) => {
    try {
      await authService.updateUser(target.id, { revoke_sessions: true });
      toast.success(`Active sessions revoked for ${target.name}`);
    } catch (err) {
      toast.error((err as Error).message || "Failed to revoke sessions");
    }
  };

  const handleToggleAudit = async () => {
    const next = !showAudit;
    setShowAudit(next);
    if (next) {
      try {
        const logs = await authService.listAuditLogs(25);
        setAuditLogs(logs);
      } catch {
        toast.error("Failed to load audit logs");
      }
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-brand-accent" />
          <h2 className="text-[13px] font-semibold text-theme-tertiary uppercase tracking-wider">
            Team &amp; Access (Admin)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateInvite}
            disabled={creatingInvite}
            className="px-3 py-1.5 rounded-md bg-surface-l2 hover:bg-surface-l3 text-brand-accent text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{creatingInvite ? "Generating..." : "Invite Link"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddingMember(!isAddingMember)}
            className="px-3 py-1.5 rounded-md bg-brand-accent text-text-on-accent text-[12px] font-medium flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      {/* Invite Link Banner */}
      {inviteUrl && (
        <div className="p-3.5 bg-surface-l2 border border-brand-accent/30 rounded-md flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-theme-primary">
              One-Time Invite Link (expires in 7 days)
            </div>
            <div className="text-[12px] font-mono text-theme-secondary truncate mt-0.5">
              {inviteUrl}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="shrink-0 px-3 py-1.5 rounded-md bg-surface-l3 hover:bg-surface-l4 text-theme-primary text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            {copiedInvite ? <Check className="w-3.5 h-3.5 text-semantic-success" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedInvite ? "Copied" : "Copy"}</span>
          </button>
        </div>
      )}

      {/* Direct Add Member Form */}
      {isAddingMember && (
        <form onSubmit={handleCreateMember} className="p-4 bg-surface-l2 rounded-md space-y-3.5">
          <div className="text-[13px] font-semibold text-theme-primary">
            Create Member Account
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Display name"
              required
              className="bg-surface-l3 border border-theme-subtle rounded-md px-3 py-2 text-[13px] text-theme-primary outline-none"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="friend@example.com"
              required
              className="bg-surface-l3 border border-theme-subtle rounded-md px-3 py-2 text-[13px] text-theme-primary outline-none"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Temporary password (min 8 chars)"
              minLength={8}
              required
              className="bg-surface-l3 border border-theme-subtle rounded-md px-3 py-2 text-[13px] text-theme-primary outline-none"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as "member" | "admin")}
              className="bg-surface-l3 border border-theme-subtle rounded-md px-3 py-2 text-[13px] text-theme-primary outline-none"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={creatingUser}
              className="px-4 py-1.5 rounded-md bg-brand-accent text-text-on-accent text-[13px] font-medium cursor-pointer disabled:opacity-50"
            >
              {creatingUser ? "Creating..." : "Create Account"}
            </button>
            <button
              type="button"
              onClick={() => setIsAddingMember(false)}
              className="px-3 py-1.5 rounded-md bg-surface-l3 text-theme-secondary text-[13px] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Signup Policy Toggle */}
      <div className="flex items-center justify-between p-3.5 bg-surface-l2 rounded-md">
        <div>
          <div className="text-[14px] font-medium text-theme-primary">
            Allow open registration
          </div>
          <p className="text-[12.5px] text-theme-secondary">
            When disabled (recommended), new users can only register via an Admin invite link.
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleSignup}
          className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
            allowSignup
              ? "bg-semantic-warning/15 text-semantic-warning"
              : "bg-surface-l3 text-theme-secondary hover:text-theme-primary"
          }`}
        >
          {allowSignup ? "Open Signup ON" : "Invite-Only"}
        </button>
      </div>

      {/* Members List */}
      {loading ? (
        <div className="p-4 bg-surface-l2 rounded-md flex items-center justify-center">
          <Loader2 className="w-4 h-4 animate-spin text-theme-tertiary" />
        </div>
      ) : (
        <div className="space-y-2">
          {users.map((u) => {
            const isSelf = currentUser?.id === u.id;
            return (
              <div
                key={u.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-surface-l2 rounded-md"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-theme-primary truncate">
                      {u.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10.5px] font-mono rounded-full uppercase ${
                        u.role === "admin"
                          ? "bg-brand-accent/15 text-brand-accent"
                          : "bg-surface-l3 text-theme-secondary"
                      }`}
                    >
                      {u.role}
                    </span>
                    {!u.is_active && (
                      <span className="px-2 py-0.5 text-[10.5px] font-mono rounded-full bg-semantic-danger/15 text-semantic-danger uppercase">
                        Disabled
                      </span>
                    )}
                    {isSelf && (
                      <span className="text-[11px] text-theme-tertiary font-mono">(you)</span>
                    )}
                  </div>
                  <div className="text-[12.5px] text-theme-secondary truncate">{u.email}</div>
                </div>

                {!isSelf && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleRole(u)}
                      className="px-2.5 py-1 rounded bg-surface-l3 hover:bg-surface-l4 text-[12px] text-theme-secondary hover:text-theme-primary flex items-center gap-1 cursor-pointer"
                      title="Toggle admin/member role"
                    >
                      {u.role === "admin" ? <ShieldOff className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                      <span>{u.role === "admin" ? "Demote" : "Make Admin"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRevokeSessions(u)}
                      className="px-2.5 py-1 rounded bg-surface-l3 hover:bg-surface-l4 text-[12px] text-theme-secondary hover:text-theme-primary flex items-center gap-1 cursor-pointer"
                      title="Revoke active sessions"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Revoke</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleActive(u)}
                      className={`px-2.5 py-1 rounded text-[12px] font-medium cursor-pointer ${
                        u.is_active
                          ? "bg-semantic-danger/10 text-semantic-danger hover:bg-semantic-danger/20"
                          : "bg-semantic-success/10 text-semantic-success hover:bg-semantic-success/20"
                      }`}
                    >
                      {u.is_active ? "Disable" : "Enable"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Minimal Audit Log Drawer */}
      <div className="pt-1">
        <button
          type="button"
          onClick={handleToggleAudit}
          className="text-[12.5px] font-medium text-theme-secondary hover:text-theme-primary flex items-center gap-1.5 cursor-pointer"
        >
          <History className="w-3.5 h-3.5" />
          <span>{showAudit ? "Hide recent security audit logs" : "View recent security audit logs"}</span>
        </button>

        {showAudit && (
          <div className="mt-2 p-3 bg-surface-l2 rounded-md max-h-56 overflow-y-auto space-y-1.5 text-[12px] font-mono">
            {auditLogs.length === 0 ? (
              <div className="text-theme-tertiary">No audit events recorded yet.</div>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-2 py-1 border-b border-theme-subtle/40 last:border-0">
                  <span className="text-theme-primary truncate">{log.action}</span>
                  <span className="text-theme-tertiary shrink-0">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}

