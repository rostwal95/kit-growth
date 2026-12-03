# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Experiment API", type: :request do
  include ActiveSupport::Testing::TimeHelpers

  let(:now) { Time.current }
  let(:workspace) do
    treatment = experiment.experiment_variants.find_by!(key: "treatment")
    create_eligible_workspace_for_variant(experiment: experiment, variant: treatment, at: now - 5.minutes)
  end
  let(:user) { create_user }
  let(:headers) do
    add_membership(user: user, workspace: workspace)
    bearer_headers(user: user, workspace: workspace)
  end
  let!(:experiment) { create_experiment(at: now).first }

  it "runs assignment, exposure, and readout as separate API operations" do
    post "/v1/experiments/#{experiment.key}/assignment", headers: headers, as: :json

    expect(response).to have_http_status(:ok)
    assignment = response.parsed_body.dig("data", "assignment")
    expect(assignment).to include("unit_id" => workspace.id, "allocation_version" => 1)
    expect(response.parsed_body.dig("data", "active")).to be(true)
    expect(response.parsed_body.dig("data", "should_render_treatment")).to be(true)
    expect(Event.where(event_type: "experiment_exposed", subject_id: workspace.id)).to be_empty

    post "/v1/experiments/#{experiment.key}/exposure",
      params: { assignment_id: assignment.fetch("id") }, headers: headers, as: :json

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).to include("recorded" => true, "active" => true)

    form = Form.create!(
      workspace: workspace,
      name: "Activation capture",
      status: "draft",
      display_mode: "inline",
      document: { "type" => "doc", "content" => [] },
      settings: {}
    )
    2.times { post "/v1/forms/#{form.id}/publish", headers: headers, as: :json }
    expect(response).to have_http_status(:ok)
    expect(Event.where(event_type: "capture_published", subject_id: workspace.id).count).to eq(1)

    get "/v1/experiments/#{experiment.key}/readout", headers: headers

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).to include(
      "status" => "insufficient_evidence",
      "experiment_key" => experiment.key
    )
    pending = response.parsed_body.dig("data", "results", "variants")
    expect(pending.sum { |variant| variant.fetch("pending_exposure_count") }).to eq(1)
    expect(pending.sum { |variant| variant.fetch("conversion_count") }).to eq(0)

    travel 24.hours do
      get "/v1/experiments/#{experiment.key}/readout", headers: bearer_headers(user: user, workspace: workspace)
      expect(response).to have_http_status(:ok)
      mature = response.parsed_body.dig("data", "results", "variants")
      expect(mature.sum { |variant| variant.fetch("pending_exposure_count") }).to eq(0)
      expect(mature.sum { |variant| variant.fetch("conversion_count") }).to eq(1)
    end
  end

  it "keeps the baseline UI for control while still allowing exposure measurement" do
    control = experiment.experiment_variants.find_by!(key: "control")
    control_workspace = create_eligible_workspace_for_variant(
      experiment: experiment,
      variant: control,
      at: now - 5.minutes
    )
    control_user = create_user
    add_membership(user: control_user, workspace: control_workspace)
    control_headers = bearer_headers(user: control_user, workspace: control_workspace)

    post "/v1/experiments/#{experiment.key}/assignment", headers: control_headers, as: :json

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("data", "assignment", "variant", "key")).to eq("control")
    expect(response.parsed_body.dig("data", "should_render_treatment")).to be(false)
  end

  it "rolls back publication when conversion persistence fails" do
    form = Form.create!(
      workspace: workspace,
      name: "Transactional capture",
      status: "draft",
      display_mode: "inline",
      document: { "type" => "doc", "content" => [] },
      settings: {}
    )
    assignment = Experiments::AssignmentService.call(
      experiment: experiment,
      unit_id: workspace.id,
      at: now
    ).assignment
    Experiments::ExposureService.call(assignment: assignment, at: now + 1.minute)
    allow(Experiments::ConversionTracker).to receive(:capture_published!).and_raise("projection failed")

    post "/v1/forms/#{form.id}/publish", headers: headers, as: :json

    expect(response).to have_http_status(:internal_server_error)
    expect(form.reload.status).to eq("draft")
  end

  it "removes the treatment immediately when a platform operator activates the kill switch" do
    allow(ENV).to receive(:fetch).and_call_original
    allow(ENV).to receive(:fetch).with("PLATFORM_OPERATOR_USER_IDS", "").and_return(user.id)
    patch "/v1/feature_flags/#{experiment.feature_flag_key}",
      params: { kill_switch: true }, headers: headers, as: :json

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).to include(
      "kill_switch" => true,
      "effective" => false,
      "reason" => "kill_switch_active"
    )

    post "/v1/experiments/#{experiment.key}/assignment", headers: headers, as: :json
    expect(response.parsed_body.fetch("data")).to include(
      "active" => false,
      "should_render_treatment" => false,
      "reason" => "kill_switch_active"
    )
  end

  it "denies platform mutations to workspace owners, including owners of a second workspace" do
    other_workspace = Workspace.create!(name: "Other experiment workspace")
    other_owner = create_user
    add_membership(user: other_owner, workspace: other_workspace)
    other_headers = bearer_headers(user: other_owner, workspace: other_workspace)

    patch "/v1/feature_flags/#{experiment.feature_flag_key}",
      params: { kill_switch: true }, headers: headers, as: :json
    expect(response).to have_http_status(:forbidden)
    expect(response.parsed_body.dig("error", "code")).to eq("platform_operator_required")

    patch "/v1/experiments/#{experiment.key}",
      params: { minimum_sample_size: 10 }, headers: other_headers, as: :json
    expect(response).to have_http_status(:forbidden)

    post "/v1/experiments/#{experiment.key}/lifecycle",
      params: { status: "paused" }, headers: other_headers, as: :json
    expect(response).to have_http_status(:forbidden)
    expect(FeatureFlag.find_by!(key: experiment.feature_flag_key).kill_switch).to be(false)
    expect(experiment.reload.status).to eq("running")
  end
end
