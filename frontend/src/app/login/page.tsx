"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { authService } from "@/lib/api/services/auth.service";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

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
      toast.success("Signed in");
      router.replace("/");
    } catch (err) {
      toast.error((err as Error).message || "Invalid email or password");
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
      <Card className="w-full max-w-[360px] bg-surface-l1 border-border shadow-none">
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
          <CardTitle className="text-base font-medium tracking-tight">Sign in</CardTitle>
          <CardDescription className="text-xs text-theme-tertiary">
            Access your personal Taskure workspace.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="login-email">Email</FieldLabel>
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  className="bg-surface-l2"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="login-password">Password</FieldLabel>
                <Input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="bg-surface-l2"
                />
              </Field>
            </FieldGroup>

            <Button type="submit" size="md" disabled={submitting} className="w-full mt-1">
              {submitting && <Spinner data-icon="inline-start" />}
              <span>{submitting ? "Signing in..." : "Sign in"}</span>
            </Button>
          </form>
        </CardContent>

        {allowSignup && (
          <CardFooter className="justify-center">
            <p className="text-[13px] text-muted-foreground">
              Need an account?{" "}
              <Link href="/register" className="text-primary hover:underline font-medium">
                Create account
              </Link>
            </p>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
