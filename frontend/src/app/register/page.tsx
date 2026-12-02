"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { authService } from "@/lib/api/services/auth.service";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Spinner className="size-5 text-primary" />
      </div>
    );
  }

  const canRegister = Boolean(inviteToken) || allowSignup;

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
          <CardTitle className="text-base font-medium tracking-tight">Create account</CardTitle>
          <CardDescription className="text-xs text-theme-tertiary">
            {canRegister
              ? "Start your own isolated Taskure workspace."
              : "Registration is disabled. Ask an admin for an invite link."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {canRegister ? (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="register-name">Name</FieldLabel>
                  <Input
                    id="register-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="bg-surface-l2"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="register-email">Email</FieldLabel>
                  <Input
                    id="register-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="bg-surface-l2"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="register-password">Password (min 8 chars)</FieldLabel>
                  <Input
                    id="register-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    required
                    className="bg-surface-l2"
                  />
                </Field>
              </FieldGroup>

              <Button type="submit" size="md" disabled={submitting} className="w-full mt-1">
                {submitting && <Spinner data-icon="inline-start" />}
                <span>{submitting ? "Creating account..." : "Create account"}</span>
              </Button>
            </form>
          ) : (
            <div className="flex justify-center">
              <Button asChild variant="secondary">
                <Link href="/login">Back to Sign in</Link>
              </Button>
            </div>
          )}
        </CardContent>

        <CardFooter className="justify-center">
          <p className="text-[13px] text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Spinner className="size-5 text-primary" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
