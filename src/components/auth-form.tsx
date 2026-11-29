"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, RefreshCcw } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/auth/safe-next";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface AuthFormProps {
  mode: "login" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSignup = mode === "signup";

  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const rawNext = searchParams.get("next");
  const nextPath = React.useMemo(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    return safeNextPath(rawNext, origin);
  }, [rawNext]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();

    if (isSignup) {
      const trimmedName = displayName.trim();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: trimmedName
          ? {
              data: {
                display_name: trimmedName,
              },
            }
          : undefined,
      });

      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      if (data.session) {
        toast.success("Account created — welcome to PartCycle!");
        router.push(nextPath);
        router.refresh();
        return;
      }

      toast.success("Check your email to confirm your account, then sign in.");
      router.push("/login");
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }

    toast.success("Signed in");
    router.push(nextPath);
    router.refresh();
  }

  return (
    <Card className="animate-fade-up mx-auto w-full max-w-md bg-background/80 shadow-2xl shadow-foreground/10 backdrop-blur-xl">
      <CardHeader className="space-y-1 pt-2">
        <span className="mb-3 flex size-10 items-center justify-center bg-primary text-primary-foreground">
          <RefreshCcw className="size-5" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <CardTitle className="font-heading tracking-tight text-2xl font-semibold">
          {isSignup ? "Create an account" : "Sign in to PartCycle"}
        </CardTitle>
        <CardDescription>
          {isSignup
            ? "Buy and sell used auto parts across Kelowna and the Okanagan."
            : "Sign in to list parts, manage your garage, and message sellers."}
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          {isSignup && (
            <div className="space-y-1.5">
              <label htmlFor="displayName" className="text-xs font-medium text-muted-foreground">
                Name <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="displayName"
                type="text"
                autoComplete="name"
                placeholder="Alex Rivera"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={loading}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-medium text-muted-foreground">
              Email
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs font-medium text-muted-foreground">
              Password
            </label>
            <Input
              id="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={6}
              placeholder={isSignup ? "At least 6 characters" : "••••••••"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
        </CardContent>

        <div className="mt-6 flex flex-col gap-3 px-4">
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
            {isSignup ? "Create account" : "Sign in"}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            {isSignup ? (
              <>
                Already have an account?{" "}
                <Link
                  href={
                    nextPath !== "/"
                      ? `/login?next=${encodeURIComponent(nextPath)}`
                      : "/login"
                  }
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to PartCycle?{" "}
                <Link
                  href={
                    nextPath !== "/"
                      ? `/signup?next=${encodeURIComponent(nextPath)}`
                      : "/signup"
                  }
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Create an account
                </Link>
              </>
            )}
          </p>
        </div>
      </form>
    </Card>
  );
}
