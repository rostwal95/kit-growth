"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import WorkspacePreview from "@/components/onboarding/WorkspacePreview";
import { api } from "@/lib/api";
import { isDemoRuntime } from "@/lib/runtime";

export default function SignupPage() {
  const router = useRouter();
  const demoRuntime = isDemoRuntime();
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const handleLogin = async () => {
    if (isLoggingIn) return;
    if (!loginEmail.trim() || !loginPassword.trim()) {
      toast.error("Enter your email and password");
      return;
    }
    setIsLoggingIn(true);
    try {
      if (demoRuntime) {
        toast.success("Demo sign-in simulated — no credentials were sent");
        router.push("/dashboard");
        return;
      }
      await api.login(loginEmail, loginPassword);
      toast.success("Welcome back");
      router.push("/dashboard");
    } catch {
      toast.error("Invalid email or password");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCreateAccount = async () => {
    if (isCreating) return;
    if (!signupEmail.trim() || !signupPassword.trim()) {
      toast.error("Enter your email and password");
      return;
    }
    if (!termsAccepted) {
      toast.error("Accept the terms to continue");
      return;
    }
    setIsCreating(true);
    try {
      if (demoRuntime) {
        toast.success(
          "Demo account created locally — no credentials were sent",
        );
        router.push("/dashboard");
        return;
      }
      await api.createUser({
        email: signupEmail.trim(),
        name: signupName.trim() || undefined,
        password: signupPassword,
      });
      await api.login(signupEmail, signupPassword);
      toast.success("Account created");
      router.push("/onboarding");
    } catch {
      toast.error("Could not create account");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_0.9fr] bg-[#f6f1eb]">
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md space-y-8">
          <div className="flex items-center gap-3">
            <div className="text-4xl font-black tracking-tight text-text">
              Kit
            </div>
          </div>

          {demoRuntime ? (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-950">
              Public demo mode: authentication is simulated in this browser and
              these credentials are never transmitted.
            </div>
          ) : null}

          <Tabs defaultValue="login">
            <TabsList className="w-full rounded-none bg-transparent p-0 border-b border-border">
              <TabsTrigger
                value="login"
                className="flex-1 rounded-none border-b-2 border-transparent bg-transparent data-[state=active]:border-text data-[state=active]:bg-transparent"
              >
                Log in
              </TabsTrigger>
              <TabsTrigger
                value="create"
                className="flex-1 rounded-none border-b-2 border-transparent bg-transparent data-[state=active]:border-text data-[state=active]:bg-transparent"
              >
                Create account
              </TabsTrigger>
            </TabsList>

            <TabsContent value="login" asChild>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleLogin();
                }}
              >
                <div className="space-y-2">
                  <label htmlFor="login-email" className="text-sm font-medium">
                    Email
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="you@creator.com"
                    className="bg-white"
                    value={loginEmail}
                    onChange={(event) => setLoginEmail(event.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="login-password"
                    className="text-sm font-medium"
                  >
                    Password
                  </label>
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="********"
                    className="bg-white"
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-black text-white hover:bg-black/90"
                  disabled={isLoggingIn}
                >
                  {isLoggingIn ? "Logging in..." : "Log in"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="create" asChild>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleCreateAccount();
                }}
              >
                <div className="space-y-2">
                  <label htmlFor="signup-name" className="text-sm font-medium">
                    Name
                  </label>
                  <Input
                    id="signup-name"
                    placeholder="Your name"
                    className="bg-white"
                    value={signupName}
                    onChange={(event) => setSignupName(event.target.value)}
                    autoComplete="name"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="signup-email" className="text-sm font-medium">
                    Email
                  </label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="you@creator.com"
                    className="bg-white"
                    value={signupEmail}
                    onChange={(event) => setSignupEmail(event.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="signup-password"
                    className="text-sm font-medium"
                  >
                    Password
                  </label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="********"
                    className="bg-white"
                    value={signupPassword}
                    onChange={(event) => setSignupPassword(event.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
                <label className="flex items-start gap-3 text-sm text-text-muted">
                  <Checkbox
                    checked={termsAccepted}
                    onCheckedChange={(checked) =>
                      setTermsAccepted(checked === true)
                    }
                  />
                  <span>
                    I have read and agree to the terms of service and privacy
                    policy.
                  </span>
                </label>
                <Button
                  type="submit"
                  className="w-full bg-brand text-white hover:bg-brand/90"
                  disabled={isCreating || !termsAccepted}
                >
                  {isCreating ? "Creating..." : "Get started"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <div className="flex items-center justify-center border-t border-border bg-surface-muted px-6 py-8 lg:border-l lg:border-t-0 lg:px-10 lg:py-12">
        <div className="w-full max-w-md">
          <WorkspacePreview />
        </div>
      </div>
    </div>
  );
}
