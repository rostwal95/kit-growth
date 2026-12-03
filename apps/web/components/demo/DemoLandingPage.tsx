import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FlaskConical,
  LogIn,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const proofPoints = [
  {
    icon: CheckCircle2,
    title: "Reach first value",
    body: "Guide a new creator from setup to a published capture and first subscriber.",
  },
  {
    icon: FlaskConical,
    title: "Run an experiment",
    body: "Connect a clear hypothesis to assignment, exposure, outcomes, and guardrails.",
  },
  {
    icon: BarChart3,
    title: "Make a decision",
    body: "Read the funnel, understand the result, and record the next product decision.",
  },
];

export default function DemoLandingPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl font-black tracking-tighter">Kit</span>{" "}
            <span className="rounded-full bg-sky-100 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-800">
              Builders
            </span>
            <span className="sr-only"> home</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Credential-free demo
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-xl gap-2"
            >
              <Link href="/signup">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Log in
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-x-0 top-0 -z-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_70%)]" />
        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-text-muted">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Independent prototype
            </div>
            <h1 className="mt-6 max-w-3xl text-4xl font-black tracking-[-0.04em] text-balance sm:text-6xl">
              See where creator workflows break.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">
              Find a missed welcome enrollment or buyer tag, review a recorded
              agent repair, and check the outcome after replay in a sample
              creator workspace.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild className="gap-2">
                <Link href="/automations/integrations?app=welcome-sequence-health#reviewer-walkthrough">
                  Start the 90-second walkthrough
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/demo">Try the interactive demo</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Demo data is stored only in your browser. Email, webhooks,
              billing, and external API activity are clearly simulated.
            </p>
          </div>

          <div className="rounded-3xl border border-border bg-card p-3 shadow-2xl shadow-sky-950/10">
            <div className="rounded-2xl border border-border bg-muted/40 p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Sample creator activation
                  </p>
                  <p className="mt-2 text-2xl font-bold">68.4%</p>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                  +12.6% sample lift
                </span>
              </div>
              <div className="mt-8 space-y-4">
                {[
                  ["Profile completed", "92%"],
                  ["First capture published", "68%"],
                  ["First subscriber", "51%"],
                  ["First broadcast sent", "34%"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="flex items-center justify-between text-sm">
                      <span>{label}</span>
                      <span className="font-semibold">{value}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-sky-500"
                        style={{ width: value }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-5 md:grid-cols-3">
          {proofPoints.map(({ icon: Icon, title, body }) => (
            <article
              key={title}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-lg font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {body}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
