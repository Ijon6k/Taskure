"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { authService } from "@/lib/api/services/auth.service";

export default function SetupPage() {
  const router = useRouter();
  const [name, setName] = useState("Admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    authService
      .getStatus()
      .then((status) => {
        if (status.initialized) {
          router.replace("/login");
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      await authService.setupAdmin({ name, email, password });
      toast.success("Admin account initialized!");
      router.replace("/");
    } catch (err) {
      toast.error((err as Error).message || "Setup failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-surface-l0 flex items-center justify-center text-theme-secondary text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-brand-accent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-l0 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-surface-l1 border border-theme-subtle rounded-xl p-6 sm:p-8 shadow-elevation-l4 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Image
            src="/taskurelogo.webp"
            alt="Taskure"
            width={40}
            height={40}
            className="w-10 h-10 object-contain"
          />
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-accent/10 text-brand-accent text-[11px] font-mono uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>First-Time Setup</span>
          </div>
          <h1 className="text-xl font-semibold text-theme-primary tracking-tight">
            Create Admin Account
          </h1>
          <p className="text-[13px] text-theme-secondary">
            Set up the primary administrator for your self-hosted Taskure workspace.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-theme-tertiary uppercase tracking-wider">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full bg-surface-l2 border border-theme-subtle rounded-lg px-3 py-2 text-[14px] text-theme-primary outline-none focus:border-brand-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-theme-tertiary uppercase tracking-wider">
              Admin Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yourdomain.com"
              required
              className="w-full bg-surface-l2 border border-theme-subtle rounded-lg px-3 py-2 text-[14px] text-theme-primary placeholder:text-theme-tertiary outline-none focus:border-brand-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-theme-tertiary uppercase tracking-wider">
              Password (min 8 chars)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
              className="w-full bg-surface-l2 border border-theme-subtle rounded-lg px-3 py-2 text-[14px] text-theme-primary outline-none focus:border-brand-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-theme-tertiary uppercase tracking-wider">
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
              className="w-full bg-surface-l2 border border-theme-subtle rounded-lg px-3 py-2 text-[14px] text-theme-primary outline-none focus:border-brand-accent"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-brand-accent hover:opacity-90 text-text-on-accent font-semibold text-[14px] transition-opacity disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Initializing..." : "Initialize Workspace"}
          </button>
        </form>
      </div>
    </div>
  );
}

