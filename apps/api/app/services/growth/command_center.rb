# frozen_string_literal: true

module Growth
  class CommandCenter
    def self.call(workspace:, scenario: nil, range: "30d")
      new(workspace: workspace, scenario: scenario, range: range).call
    end

    def initialize(workspace:, scenario:, range:)
      @workspace = workspace
      @scenario_key = scenario.presence || inferred_scenario
      @range = range
    end

    def call
      scenario = ScenarioCatalog.fetch(key: @scenario_key, range: @range)
      experiment = Experiment.find_by(key: "activation-checklist-v1")
      readout = current_readout(experiment)

      {
        meta: {
          scenario: @scenario_key,
          scenario_label: scenario.fetch("label"),
          description: scenario.fetch("description"),
          range: @range,
          illustrative: true,
          generated_at: Time.current.utc.iso8601
        },
        overview: scenario.fetch("overview"),
        funnel: scenario.fetch("funnel"),
        cohorts: scenario.fetch("cohorts"),
        opportunities: scenario.fetch("opportunities"),
        active_experiment: serialize_experiment(experiment),
        current_readout: serialize_readout(readout),
        readout_history: serialize_readout_history(experiment),
        metric_contracts: relevant_contracts(scenario),
        data_quality: Metrics::Repository.new(workspace: @workspace).data_quality_status
      }
    end

    private

    def inferred_scenario
      latest_activity = Event.where(workspace: @workspace).maximum(:occurred_at)
      return "at_risk_creator" if latest_activity && latest_activity < 30.days.ago
      return "growing_creator" if @workspace.subscribers.exists? || @workspace.forms.where(status: "published").exists?

      "new_creator"
    end

    def current_readout(experiment)
      return nil unless experiment

      Experiments::ReadoutService.generate!(experiment: experiment)
    end

    def relevant_contracts(scenario)
      keys = scenario.fetch("funnel").filter_map { |stage| stage["metric_contract_key"] }.uniq
      keys.filter_map { |key| Metrics::ContractRegistry.find(key) }
    end

    def serialize_experiment(experiment)
      return nil unless experiment

      {
        id: experiment.id,
        key: experiment.key,
        name: experiment.name,
        hypothesis: experiment.hypothesis,
        status: experiment.status,
        metric_contract_key: experiment.metric_contract_key,
        allocation_version: experiment.allocation_version,
        minimum_sample_size: experiment.minimum_sample_size
      }
    end

    def serialize_readout(readout)
      return nil unless readout

      {
        id: readout.id,
        status: readout.status,
        window_start: readout.window_start.utc.iso8601,
        window_end: readout.window_end.utc.iso8601,
        generated_at: readout.generated_at.utc.iso8601,
        results: readout.results,
        limitations: readout.limitations
      }
    end

    def serialize_readout_history(experiment)
      return [] unless experiment

      experiment.growth_readouts.order(generated_at: :desc).limit(5).map { |readout| serialize_readout(readout) }
    end
  end
end
