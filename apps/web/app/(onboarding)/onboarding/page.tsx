"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeDollarSign,
  FileUp,
  Mail,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import WorkspacePreview from "@/components/onboarding/WorkspacePreview";
import { cn } from "@/lib/utils";

const steps = [
  { id: "welcome", label: "Welcome" },
  { id: "audience", label: "Audience size" },
  { id: "about", label: "About you" },
  { id: "goal", label: "Pick your goal" },
  { id: "checklist", label: "First week" },
  { id: "subscriber", label: "Add subscriber" },
];

const audienceOptions = [
  "Just starting",
  "1-1,000",
  "1,000-5,000",
  "5,000-10,000",
  "10,000+",
];

const creatorOptions = [
  "Artist",
  "Athlete",
  "Author",
  "Chef",
  "Coach",
  "Designer",
  "Educator",
  "Entrepreneur",
  "Filmmaker",
  "Influencer",
  "Journalist",
  "Maker",
  "Musician",
  "Photographer",
  "Podcaster",
  "Streamer",
  "YouTuber",
  "Something else",
];

const goalOptions = [
  {
    id: "grow",
    title: "Grow my list",
    description: "Gather subscribers with landing pages or forms.",
    icon: Users,
  },
  {
    id: "send",
    title: "Send emails",
    description: "Send broadcasts or build multi-email sequences.",
    icon: Mail,
  },
  {
    id: "earn",
    title: "Earn an income",
    description: "Sell digital products or offer memberships.",
    icon: BadgeDollarSign,
  },
  {
    id: "explore",
    title: "Just looking around",
    description: "Explore the platform and see what is possible.",
    icon: Sparkles,
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [activeStep, setActiveStep] = useState(0);
  const [usesTool, setUsesTool] = useState<string | null>(null);
  const [audienceSize, setAudienceSize] = useState<string | null>(null);
  const [domain, setDomain] = useState("my-creator-name");
  const [creatorTypes, setCreatorTypes] = useState<string[]>([]);
  const [goal, setGoal] = useState<string | null>(null);
  const [subscriberMethod, setSubscriberMethod] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const previousStep = useRef(activeStep);

  const step = steps[activeStep];
  const totalSteps = steps.length;
  const isLastStep = activeStep === totalSteps - 1;
  const trimmedDomain = domain.trim();

  useEffect(() => {
    if (previousStep.current === activeStep) return;
    previousStep.current = activeStep;
    mainRef.current?.querySelector("h1")?.focus();
  }, [activeStep]);

  const isStepComplete = (stepId: string) => {
    switch (stepId) {
      case "welcome":
        return usesTool !== null;
      case "audience":
        return audienceSize !== null;
      case "about":
        return trimmedDomain.length > 0 && creatorTypes.length > 0;
      case "goal":
        return goal !== null;
      case "subscriber":
        return subscriberMethod !== null;
      default:
        return true;
    }
  };
  const isStepValid = isStepComplete(step.id);

  const toggleCreatorType = (type: string) => {
    setCreatorTypes((prev) => {
      if (prev.includes(type)) {
        return prev.filter((item) => item !== type);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, type];
    });
  };

  const handleNext = () => {
    if (!isStepValid) {
      return;
    }
    if (activeStep >= totalSteps - 1) {
      router.push("/dashboard");
      return;
    }
    setActiveStep((prev) => Math.min(prev + 1, totalSteps - 1));
  };

  const handleBack = () => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  const selectedPill =
    "bg-black text-white border-black shadow-sm hover:bg-black/90";
  const unselectedPill = "bg-white/70 text-text border-border hover:bg-white";

  return (
    <div className="min-h-screen lg:flex bg-[#f6f1eb]">
      <aside className="flex shrink-0 items-center justify-between gap-4 bg-text px-6 py-4 text-bg lg:block lg:w-64 lg:px-8 lg:py-10">
        <div className="text-3xl font-bold tracking-tight">kit</div>
        <p aria-current="step" className="text-right text-sm lg:hidden">
          <span className="font-semibold">{step.label}</span>
          <span className="ml-2 text-bg/85">
            {activeStep + 1} of {totalSteps}
          </span>
        </p>
        <nav
          aria-label="Onboarding steps"
          className="mt-10 hidden space-y-2 text-sm lg:block"
        >
          {steps.map((item, index) => {
            const isActive = index === activeStep;
            const isComplete = index < activeStep;
            const canJump = steps
              .slice(0, index)
              .every((stepItem) => isStepComplete(stepItem.id));
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "step" : undefined}
                disabled={!canJump}
                onClick={() => setActiveStep(index)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  isActive
                    ? "bg-bg/15 font-semibold"
                    : canJump
                      ? "hover:bg-bg/10"
                      : "cursor-not-allowed text-bg/75",
                )}
              >
                <span className="text-xs">{index + 1}.</span>
                <span>{item.label}</span>
                {isComplete ? <span className="sr-only">Complete</span> : null}
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 grid xl:grid-cols-[1.2fr_0.8fr]">
        <main ref={mainRef} className="px-6 py-8 sm:px-10 sm:py-12 lg:px-14">
          <div className="max-w-2xl space-y-10">
            {step.id === "welcome" && (
              <div className="space-y-6">
                <div>
                  <p className="text-sm text-text-muted">
                    Welcome! Tell us about yourself.
                  </p>
                  <h1 tabIndex={-1} className="mt-3 text-4xl font-semibold">
                    Do you already use an email marketing tool?
                  </h1>
                </div>
                <div className="flex gap-3">
                  {["Yes", "No"].map((option) => (
                    <Button
                      key={option}
                      variant="outline"
                      className={cn(
                        "rounded-full px-6 transition-colors",
                        usesTool === option ? selectedPill : unselectedPill,
                      )}
                      onClick={() => setUsesTool(option)}
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {step.id === "audience" && (
              <div className="space-y-6">
                <div>
                  <p className="text-sm text-text-muted">
                    A quick sizing check.
                  </p>
                  <h1 tabIndex={-1} className="mt-3 text-4xl font-semibold">
                    How big is your audience?
                  </h1>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {audienceOptions.map((option) => (
                    <Button
                      key={option}
                      variant="outline"
                      className={cn(
                        "justify-start rounded-full transition-colors",
                        audienceSize === option ? selectedPill : unselectedPill,
                      )}
                      onClick={() => setAudienceSize(option)}
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {step.id === "about" && (
              <div className="space-y-8">
                <div className="space-y-3">
                  <h1 tabIndex={-1} className="text-4xl font-semibold">
                    Now choose a custom domain.
                  </h1>
                  <p className="text-sm text-text-muted">
                    This will be the URL for your landing pages and products.
                  </p>
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-white px-4">
                    <Input
                      value={domain}
                      onChange={(event) => setDomain(event.target.value)}
                      className="border-none bg-transparent px-0 focus-visible:ring-0"
                    />
                    <span className="text-sm text-text-muted">.kit.com</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <h2 className="text-3xl font-semibold">
                      What kind of creator are you?
                    </h2>
                    <p className="text-sm text-text-muted">
                      Select up to three.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {creatorOptions.map((option) => (
                      <Button
                        key={option}
                        variant="outline"
                        size="sm"
                        className={cn(
                          "rounded-full px-4 transition-colors",
                          creatorTypes.includes(option)
                            ? selectedPill
                            : unselectedPill,
                        )}
                        onClick={() => toggleCreatorType(option)}
                      >
                        {option}
                      </Button>
                    ))}
                  </div>
                  {creatorTypes.length >= 3 && (
                    <p className="text-xs text-text-muted">
                      Maximum of three selections reached.
                    </p>
                  )}
                </div>
              </div>
            )}

            {step.id === "goal" && (
              <div className="space-y-6">
                <div>
                  <h1 tabIndex={-1} className="text-4xl font-semibold">
                    What do you hope to achieve with Kit?
                  </h1>
                  <p className="mt-2 text-sm text-text-muted">
                    We&apos;ll use this answer to set you up for success.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {goalOptions.map((option) => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setGoal(option.id)}
                        className="text-left"
                      >
                        <Card
                          className={cn(
                            "p-4 transition hover:border-text/40 bg-[#f1efec]",
                            goal === option.id
                              ? "border-black/80 bg-white shadow-sm"
                              : "border-transparent",
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted text-text">
                              <Icon className="h-5 w-5" />
                            </div>
                            <div>
                              <h3 className="text-sm font-semibold">
                                {option.title}
                              </h3>
                              <p className="text-xs text-text-muted">
                                {option.description}
                              </p>
                            </div>
                          </div>
                        </Card>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step.id === "checklist" && (
              <div className="space-y-6">
                <div>
                  <h1 tabIndex={-1} className="text-4xl font-semibold">
                    Welcome to Kit, Lissette
                  </h1>
                  <p className="mt-2 text-sm text-text-muted">
                    Here&apos;s exactly what to do during your first week to
                    start reaching more people.
                  </p>
                </div>
                <Card className="p-0 overflow-hidden">
                  <div className="flex items-center gap-4 border-b border-border bg-surface-muted/60 px-6 py-5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold">
                        Let&apos;s set you up for success
                      </h3>
                      <p className="text-sm text-text-muted">
                        Here&apos;s exactly what to do during your first week
                        with Kit.
                      </p>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    {[
                      {
                        id: "domain",
                        label: "Set your Kit domain",
                        description: "Pick a URL for your landing pages.",
                        action: "Edit domain",
                        done: true,
                      },
                      {
                        id: "subscriber",
                        label: "Add a subscriber",
                        description: "Start by adding your own email address.",
                        action: "Add subscriber",
                        done: false,
                      },
                      {
                        id: "confirm",
                        label: "Confirm your email address",
                        description: "Verify your sender identity.",
                        action: "Send confirmation",
                        done: true,
                      },
                      {
                        id: "landing",
                        label: "Create a landing page",
                        description: "Publish your first sign-up page.",
                        action: "Create page",
                        done: false,
                      },
                      {
                        id: "draft",
                        label: "Write your first email draft",
                        description: "Outline your first broadcast.",
                        action: "Start draft",
                        done: false,
                      },
                    ].map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-4"
                      >
                        <label className="flex items-start gap-3 text-sm">
                          <Checkbox defaultChecked={item.done} />
                          <span>
                            <span
                              className={cn(
                                "font-medium",
                                item.done && "line-through",
                              )}
                            >
                              {item.label}
                            </span>
                            <span className="block text-xs text-text-muted">
                              {item.description}
                            </span>
                          </span>
                        </label>
                        <Button variant="outline" size="sm">
                          {item.action}
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {step.id === "subscriber" && (
              <div className="space-y-6">
                <div>
                  <h1 tabIndex={-1} className="text-4xl font-semibold">
                    Let&apos;s add your first subscriber
                  </h1>
                  <p className="mt-2 text-sm text-text-muted">
                    Choose the quickest way to get your list into Kit.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {[
                    {
                      id: "one",
                      title: "One subscriber",
                      description: "Add a single subscriber.",
                      icon: Users,
                    },
                    {
                      id: "csv",
                      title: "Import CSV",
                      description: "Bulk import multiple subscribers.",
                      icon: FileUp,
                    },
                    {
                      id: "provider",
                      title: "Other provider",
                      description: "Auto-import from another provider.",
                      icon: Wand2,
                    },
                  ].map((option) => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSubscriberMethod(option.id)}
                        className="text-left"
                      >
                        <Card
                          className={cn(
                            "p-4 transition hover:border-text/40 bg-[#f1efec]",
                            subscriberMethod === option.id
                              ? "border-black/80 bg-white shadow-sm"
                              : "border-transparent",
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted">
                              <Icon className="h-5 w-5" />
                            </div>
                            <div>
                              <h3 className="text-sm font-semibold">
                                {option.title}
                              </h3>
                              <p className="text-xs text-text-muted">
                                {option.description}
                              </p>
                            </div>
                          </div>
                        </Card>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" className="rounded-full">
                    Set up recommendations
                  </Button>
                  <Button variant="outline" className="rounded-full">
                    Learn about subscriber imports
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-4">
              <Button
                variant="ghost"
                onClick={handleBack}
                disabled={activeStep === 0}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={handleNext}
                disabled={!isStepValid}
                className="rounded-full bg-black text-white hover:bg-black/90 disabled:bg-black/40 disabled:text-white/70"
              >
                {isLastStep ? "Finish setup" : "Continue"}
                {!isLastStep ? <ArrowRight className="h-4 w-4" /> : null}
              </Button>
            </div>
          </div>
        </main>

        <aside className="flex items-center justify-center border-t border-border bg-surface-muted px-6 py-8 xl:border-l xl:border-t-0 xl:px-10 xl:py-12">
          <div className="w-full max-w-sm">
            <WorkspacePreview />
          </div>
        </aside>
      </div>
    </div>
  );
}
