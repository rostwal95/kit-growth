# frozen_string_literal: true

namespace :measurement do
  desc "Report whether a workspace is safe to use for experiments"
  task data_quality: :environment do
    workspace = Workspace.find(ENV.fetch("WORKSPACE_ID"))
    puts JSON.pretty_generate(Metrics::Repository.new(workspace: workspace).data_quality_status)
  end

  desc "Rebuild managed daily rollups from immutable events"
  task rebuild_rollups: :environment do
    workspace = Workspace.find(ENV.fetch("WORKSPACE_ID"))
    result = Rollups::Rebuilder.call(workspace_id: workspace.id)
    puts JSON.pretty_generate(result)
    abort "Rollup rebuild did not reconcile" unless result.fetch(:consistent)
  end
end
