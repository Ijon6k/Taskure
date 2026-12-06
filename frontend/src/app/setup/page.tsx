"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { authService } from "@/lib/api/services/auth.service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Spinner className="size-5 text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-[380px] bg-surface-l1 border-border shadow-none">
        <CardHeader className="flex flex-col items-center text-center gap-2 pb-2">
          <div className="flex items-center justify-center gap-2 mb-1">
            <Image
              src="/taskurelogo.webp"
              alt="Taskure"
              width={28}
              height={28}
              className="size-7 rounded-md object-contain"
            />
            <span className="text-sm font-semibold tracking-tight text-theme-primary">
              Taskure
            </span>
          </div>
          <CardTitle className="text-base font-medium tracking-tight">Create admin account</CardTitle>
          <CardDescription className="text-xs text-theme-tertiary">
            Set up your workspace to manage tasks, notes, and AI.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="setup-name">Display Name</FieldLabel>
                <Input
                  id="setup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="bg-surface-l2"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="setup-email">Admin Email</FieldLabel>
                <Input
                  id="setup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  required
                  className="bg-surface-l2"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="setup-password">Password (min 8 chars)</FieldLabel>
                <Input
                  id="setup-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                  className="bg-surface-l2"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="setup-confirm">Confirm Password</FieldLabel>
                <Input
                  id="setup-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                  className="bg-surface-l2"
                />
              </Field>
            </FieldGroup>

            <Button type="submit" size="md" disabled={submitting} className="w-full mt-1">
              {submitting && <Spinner data-icon="inline-start" />}
              <span>{submitting ? "Creating..." : "Continue"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
