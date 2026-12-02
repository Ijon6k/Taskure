"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Users,
  LinkSimple,
  Copy,
  Check,
  UserPlus,
  Shield,
  ShieldSlash,
  Key,
  ClockCounterClockwise,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  authService,
  type AuthUser,
  type AuditLogEntry,
} from "@/lib/api/services/auth.service";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
      setInviteUrl(`${origin}/register?invite=${res.token}`);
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

  const handleToggleSignup = async (nextChecked: boolean) => {
    try {
      const res = await authService.toggleSignup(nextChecked);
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
      toast.success(`Account "${newName}" created`);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("member");
      setIsAddingMember(false);
      loadData();
    } catch (err) {
      toast.error((err as Error).message || "Failed to create account");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleActive = async (target: AuthUser) => {
    try {
      await authService.updateUser(target.id, { is_active: !target.is_active });
      toast.success(target.is_active ? "Account deactivated" : "Account activated");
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
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <Users className="size-4 text-primary" />
              <span>Accounts &amp; Access</span>
              <Badge variant="accent">Admin</Badge>
            </CardTitle>
            <CardDescription>
              Create accounts with isolated workspaces, generate invite links, revoke sessions, and control registration policy.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleGenerateInvite}
              disabled={creatingInvite}
            >
              {creatingInvite ? <Spinner data-icon="inline-start" /> : <LinkSimple data-icon="inline-start" />}
              <span>{creatingInvite ? "Generating..." : "Invite Link"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsAddingMember(!isAddingMember)}
            >
              <UserPlus data-icon="inline-start" />
              <span>Add Account</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {inviteUrl && (
            <Alert className="border-primary/30 bg-surface-l2 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <AlertTitle className="text-[12.5px]">One-Time Invite Link (expires in 7 days)</AlertTitle>
                <AlertDescription className="font-mono text-[12px] truncate">{inviteUrl}</AlertDescription>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCopyInvite}
                className="shrink-0"
              >
                {copiedInvite ? <Check className="text-semantic-success" /> : <Copy />}
                <span>{copiedInvite ? "Copied" : "Copy"}</span>
              </Button>
            </Alert>
          )}

          {isAddingMember && (
            <Card className="bg-surface-l2 border-border py-4">
              <CardHeader className="px-4 pb-2">
                <CardTitle className="text-[13.5px]">Create Account</CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                <form onSubmit={handleCreateMember} className="flex flex-col gap-3.5">
                  <FieldGroup className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field>
                      <FieldLabel htmlFor="member-name">Display name</FieldLabel>
                      <Input
                        id="member-name"
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Display name"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="member-email">Email</FieldLabel>
                      <Input
                        id="member-email"
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="user@example.com"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="member-password">Temporary password</FieldLabel>
                      <Input
                        id="member-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 characters"
                        minLength={8}
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel>Role</FieldLabel>
                      <Select value={newRole} onValueChange={(v) => setNewRole(v as "member" | "admin")}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="member">Member</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                  </FieldGroup>
                  <div className="flex items-center gap-2">
                    <Button type="submit" size="sm" disabled={creatingUser}>
                      {creatingUser && <Spinner data-icon="inline-start" />}
                      <span>{creatingUser ? "Creating..." : "Create Account"}</span>
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setIsAddingMember(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Signup Policy Row */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-border bg-surface-l2">
            <div className="flex flex-col gap-0.5">
              <div className="text-[13.5px] font-medium text-foreground">Allow open registration</div>
              <p className="text-[12.5px] text-muted-foreground">
                When disabled (recommended), new users can only register via an Admin invite link.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <Badge variant={allowSignup ? "warning" : "secondary"}>
                {allowSignup ? "Open" : "Invite-Only"}
              </Badge>
              <Switch
                checked={allowSignup}
                onCheckedChange={handleToggleSignup}
                aria-label="Toggle public registration"
              />
            </div>
          </div>

          {/* Members List */}
          {loading ? (
            <div className="p-6 rounded-lg border border-border bg-surface-l2 flex items-center justify-center">
              <Spinner />
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {users.map((u) => {
                const isSelf = currentUser?.id === u.id;
                return (
                  <div
                    key={u.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-surface-l2"
                  >
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[13.5px] font-medium text-foreground truncate">
                          {u.name}
                        </span>
                        <Badge variant={u.role === "admin" ? "accent" : "secondary"} className="uppercase font-mono text-[10px]">
                          {u.role}
                        </Badge>
                        {!u.is_active && (
                          <Badge variant="danger" className="uppercase font-mono text-[10px]">
                            Disabled
                          </Badge>
                        )}
                        {isSelf && (
                          <span className="text-[11px] text-muted-foreground font-mono">(you)</span>
                        )}
                      </div>
                      <div className="text-[12.5px] text-muted-foreground truncate">{u.email}</div>
                    </div>

                    {!isSelf && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          onClick={() => handleToggleRole(u)}
                          title="Toggle admin/member role"
                        >
                          {u.role === "admin" ? <ShieldSlash /> : <Shield />}
                          <span>{u.role === "admin" ? "Demote" : "Make Admin"}</span>
                        </Button>

                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          onClick={() => handleRevokeSessions(u)}
                          title="Revoke active sessions"
                        >
                          <Key />
                          <span>Revoke</span>
                        </Button>

                        <Button
                          type="button"
                          variant={u.is_active ? "danger" : "outline"}
                          size="xs"
                          onClick={() => handleToggleActive(u)}
                        >
                          {u.is_active ? "Disable" : "Enable"}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Minimal Audit Log Drawer */}
          <div className="flex flex-col gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleToggleAudit}
              className="w-fit px-2"
            >
              <ClockCounterClockwise />
              <span>{showAudit ? "Hide recent security audit logs" : "View recent security audit logs"}</span>
            </Button>

            {showAudit && (
              <div className="p-3 rounded-lg border border-border bg-surface-l2 max-h-56 overflow-y-auto flex flex-col gap-1.5 text-[12px] font-mono">
                {auditLogs.length === 0 ? (
                  <div className="text-muted-foreground">No audit events recorded yet.</div>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 py-1 border-b border-border-subtle last:border-0"
                    >
                      <span className="text-foreground truncate">{log.action}</span>
                      <span className="text-muted-foreground shrink-0">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
