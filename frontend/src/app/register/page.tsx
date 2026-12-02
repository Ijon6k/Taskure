"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { authService } from "@/lib/api/services/auth.service";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("invite") || "";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [allowSignup, setAllowSignup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    authService
      .getStatus()
      .then((status) => {
        if (!status.initialized) {
          router.replace("/setup");
          return;
        }
        setAllowSignup(status.allow_signup);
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
    setSubmitting(true);
    try {
      await authService.register({
        name,
        email,
        password,
        ...(inviteToken ? { invite_token: inviteToken } : {}),
      });
      toast.success("Account created!");
      router.replace("/");
    } catch (err) {
      toast.error((err as Error).message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-surface-l0 flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-brand-accent" />
      </div>
    );
  }

  const canRegister = Boolean(inviteToken) || allowSignup;

  return (
    <div className="min-h-screen bg-surface-l0 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm bg-surface-l1 border border-theme-subtle rounded-xl p-6 sm:p-8 shadow-elevation-l4 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Image
            src="/taskurelogo.webp"
            alt="Taskure"
            width={40}
            height={40}
            className="w-10 h-10 object-contain"
          />
          <h1 className="text-xl font-semibold text-theme-primary tracking-tight">
            Join Taskure Workspace
          </h1>
          <p className="text-[13px] text-theme-secondary">
            {inviteToken
              ? "You have been invited to join this self-hosted workspace."
              : canRegister
                ? "Create your member account."
                : "Public registration is disabled. Ask an admin for an invite link."}
          </p>
        </div>

        {canRegister ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-theme-tertiary uppercase tracking-wider">
                Name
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
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-surface-l2 border border-theme-subtle rounded-lg px-3 py-2 text-[14px] text-theme-primary outline-none focus:border-brand-accent"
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

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-brand-accent hover:opacity-90 text-text-on-accent font-semibold text-[14px] flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{submitting ? "Creating account..." : "Create Account"}</span>
            </button>
          </form>
        ) : (
          <div className="text-center">
            <Link
              href="/login"
              className="inline-block px-4 py-2 rounded-lg bg-surface-l2 hover:bg-surface-l3 text-theme-primary text-[13px] font-medium"
            >
              Back to Sign in
            </Link>
          </div>
        )}

        <p className="text-center text-[13px] text-theme-secondary">
          Already have an account?{" "}
          <Link href="/login" className="text-brand-accent hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-l0 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-brand-accent" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}

