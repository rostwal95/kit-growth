import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDemoCommandCenter } from "@/lib/demo/growth";
import scenarioFixtures from "@/lib/demo/growthScenarios.json";
import { createDemoSeed } from "@/lib/demo/seed";

describe("growth scenario parity", () => {
  it("keeps the bundled demo fixture identical to the API fixture", () => {
    const apiPath = resolve(process.cwd(), "../api/config/growth_scenarios.json");
    const apiFixture = JSON.parse(readFileSync(apiPath, "utf8"));

    expect(scenarioFixtures).toEqual(apiFixture);
  });

  it("recalculates range counts, rates, and scores from transparent inputs", () => {
    const report = buildDemoCommandCenter(
      createDemoSeed(),
      "new_creator",
      "7d",
    );

    expect(report.overview.eligible_workspaces).toBe(30);
    expect(report.funnel[1]).toMatchObject({
      count: 19,
      rate_from_previous: 0.6333,
    });
    const opportunity = report.opportunities[0];
    expect(opportunity.score).toBe(
      Number(
        (
          (opportunity.reach *
            opportunity.expected_impact *
            opportunity.confidence) /
          opportunity.effort
        ).toFixed(2),
      ),
    );
  });
});
