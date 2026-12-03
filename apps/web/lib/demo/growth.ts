import scenarioFixtures from "@/lib/demo/growthScenarios.json";
import type {
  GrowthCommandCenterData,
  GrowthRange,
  GrowthScenarioKey,
} from "@/lib/api";
import type { DemoState } from "@/lib/demo/seed";

const RANGE_FACTORS: Record<GrowthRange, number> = {
  "7d": 0.3,
  "30d": 1,
  "90d": 2.4,
};

type ScenarioFixture = Omit<
  GrowthCommandCenterData,
  | "meta"
  | "active_experiment"
  | "current_readout"
  | "readout_history"
  | "metric_contracts"
  | "data_quality"
> & {
  label: string;
  description: string;
};

const scenarios = scenarioFixtures as unknown as Record<
  GrowthScenarioKey,
  ScenarioFixture
>;

const scaleCount = (value: number, factor: number) =>
  Math.round(value * factor);

export const buildDemoCommandCenter = (
  state: DemoState,
  requestedScenario: GrowthScenarioKey | undefined,
  range: GrowthRange,
): GrowthCommandCenterData => {
  const scenarioKey = requestedScenario ?? state.scenario;
  const scenario = structuredClone(scenarios[scenarioKey]);
  const factor = RANGE_FACTORS[range];
  scenario.overview.eligible_workspaces = scaleCount(
    scenario.overview.eligible_workspaces,
    factor,
  );
  scenario.overview.monthly_revenue_cents = scaleCount(
    scenario.overview.monthly_revenue_cents,
    factor,
  );

  let previous: number | null = null;
  scenario.funnel.forEach((stage) => {
    stage.count = scaleCount(stage.count, factor);
    stage.rate_from_previous =
      previous && previous > 0
        ? Number((stage.count / previous).toFixed(4))
        : 1;
    stage.dropoff = previous === null ? 0 : previous - stage.count;
    previous = stage.count;
  });

  scenario.cohorts.forEach((cohort) => {
    cohort.eligible = scaleCount(cohort.eligible, factor);
    cohort.activated = scaleCount(cohort.activated, factor);
    cohort.week_1_retained = scaleCount(cohort.week_1_retained, factor);
    cohort.week_4_retained = scaleCount(cohort.week_4_retained, factor);
    cohort.activation_rate = cohort.eligible
      ? Number((cohort.activated / cohort.eligible).toFixed(4))
      : 0;
    cohort.week_4_retention_rate = cohort.activated
      ? Number((cohort.week_4_retained / cohort.activated).toFixed(4))
      : 0;
  });

  scenario.opportunities.forEach((opportunity) => {
    opportunity.reach = scaleCount(opportunity.reach, factor);
    opportunity.score = Number(
      (
        (opportunity.reach *
          opportunity.expected_impact *
          opportunity.confidence) /
        opportunity.effort
      ).toFixed(2),
    );
  });
  scenario.opportunities.sort((left, right) => right.score - left.score);

  const experiment = state.activationExperiment.experiment;
  return {
    meta: {
      scenario: scenarioKey,
      scenario_label: scenario.label,
      description: scenario.description,
      range,
      illustrative: true,
      generated_at: state.updatedAt,
    },
    overview: scenario.overview,
    funnel: scenario.funnel,
    cohorts: scenario.cohorts,
    opportunities: scenario.opportunities,
    active_experiment: {
      id: experiment.id,
      key: experiment.key,
      name: experiment.name,
      hypothesis: experiment.hypothesis,
      status: experiment.status,
      metric_contract_key: experiment.metric_contract_key,
      allocation_version: experiment.allocation_version,
      minimum_sample_size: experiment.minimum_sample_size,
    },
    current_readout: state.activationReadout,
    readout_history: [state.activationReadout],
    metric_contracts: [
      {
        key: experiment.metric_contract_key,
        name: "First capture published within 24 hours",
        source_events: ["workspace_created", "capture_published"],
        known_limitations: state.activationReadout.limitations,
      },
    ],
    data_quality: {
      status: "ready",
      ready_for_experiments: true,
      data_reliable: true,
      reasons: [],
      checked_at: state.updatedAt,
      rollups: { consistent: true, difference_count: 0 },
    },
  };
};
