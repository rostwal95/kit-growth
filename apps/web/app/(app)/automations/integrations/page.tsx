import Link from "next/link";
import AppsOperations from "@/components/integrations/AppsOperations";
import IntegrationHealth from "@/components/integrations/IntegrationHealth";
import KitFixtureExplorer from "@/components/integrations/KitFixtureExplorer";
import { Button } from "@/components/ui/button";
import { integrationHealthApps } from "@/lib/welcomeSequenceHealth";

const tabs = [
  ...integrationHealthApps,
  { id: "operations", title: "Operations" },
] as const;

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ app?: string | string[] }>;
}) {
  const { app } = await searchParams;
  const active = tabs.find(({ id }) => id === app) ?? tabs[0];

  return (
    <KitFixtureExplorer
      walkthroughHref={active.id === "operations" ? null : undefined}
      featured={
        <div className="space-y-4">
          <nav
            aria-label="Integration health apps"
            className="flex flex-wrap gap-2"
          >
            {tabs.map(({ id, title }) => (
              <Button
                key={id}
                asChild
                variant={active.id === id ? "secondary" : "outline"}
              >
                <Link
                  href={`/automations/integrations?app=${id}`}
                  aria-current={active.id === id ? "page" : undefined}
                  prefetch={false}
                >
                  {title}
                </Link>
              </Button>
            ))}
          </nav>
          {active.id === "operations" ? (
            <AppsOperations />
          ) : (
            <IntegrationHealth key={active.id} workflow={active.id} />
          )}
        </div>
      }
    />
  );
}
