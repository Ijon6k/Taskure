"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { authService } from "@/lib/api/services/auth.service";

export default function LoginPage() {
  const router = useRouter();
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
    setSubmitting(true);
    try {
      await authService.login({ email, password });
      toast.success("Welcome back!");
      router.replace("/");
    } catch (err) {
      toast.error((err as Error).message || "Invalid email or password");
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
            Sign in to Taskure
          </h1>
          <p className="text-[13px] text-theme-secondary">
            Enter your account credentials to access your workspace.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-theme-tertiary uppercase tracking-wider">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              className="w-full bg-surface-l2 border border-theme-subtle rounded-lg px-3 py-2 text-[14px] text-theme-primary placeholder:text-theme-tertiary outline-none focus:border-brand-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-theme-tertiary uppercase tracking-wider">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full bg-surface-l2 border border-theme-subtle rounded-lg px-3 py-2 text-[14px] text-theme-primary outline-none focus:border-brand-accent"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-brand-accent hover:opacity-90 text-text-on-accent font-semibold text-[14px] flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? "Signing in..." : "Sign in"}</span>
          </button>
        </form>

        {allowSignup && (
          <p className="text-center text-[13px] text-theme-secondary">
            Need an account?{" "}
            <Link href="/register" className="text-brand-accent hover:underline font-medium">
              Create account
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

