# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Portfolio reuse simulations", type: :request do
  let(:now) { Time.current }
  let(:workspace) do
    create_eligible_workspace(at: now - 1.hour, event_name: "creator_became_at_risk")
  end
  let(:user) { create_user }
  let(:headers) do
    add_membership(user: user, workspace: workspace)
    bearer_headers(user: user, workspace: workspace)
  end
  let!(:experiment) do
    create_experiment(
      key: "retention-nudge-v1",
      at: now,
      eligibility_event_name: "creator_became_at_risk",
      conversion_event_name: "creator_reactivated",
      attribution_window_hours: 336,
      exclude_prior_conversion: false
    ).first
  end

  it "runs the retention journey through the generic experiment APIs" do
    post "/v1/experiments/#{experiment.key}/assignment", headers: headers, as: :json
    assignment_id = response.parsed_body.dig("data", "assignment", "id")
    expect(assignment_id).to be_present

    post "/v1/experiments/#{experiment.key}/exposure",
      params: { assignment_id: assignment_id }, headers: headers, as: :json
    expect(response.parsed_body.dig("data", "recorded")).to be(true)

    post "/v1/growth/retention/reactivate", headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).to include(
      "simulated" => true,
      "external_requests" => false
    )
    expect(response.parsed_body.dig("data", "readout", "results", "attribution_window_hours")).to eq(336)
    expect(Event.where(workspace: workspace, event_type: "creator_reactivated").count).to eq(1)
  end

  it "runs idempotent preview and upgrade traces without a billing provider" do
    preview_headers = headers.merge("Idempotency-Key" => "preview-request")
    post "/v1/growth/monetization/preview",
      params: { plan_key: "creator-pro" }, headers: preview_headers, as: :json
    expect(response.parsed_body.fetch("data")).to include(
      "status" => "previewed",
      "simulated" => true,
      "external_requests" => false
    )

    upgrade_headers = headers.merge("Idempotency-Key" => "upgrade-request")
    2.times do
      post "/v1/growth/monetization/upgrade",
        params: { plan_key: "creator-pro" }, headers: upgrade_headers, as: :json
    end
    expect(response.headers["X-Idempotent-Replay"]).to eq("true")
    expect(Event.where(workspace: workspace, event_type: "billing_upgrade_completed").count).to eq(1)
  end

  it "requires a monetization idempotency key" do
    post "/v1/growth/monetization/upgrade",
      params: { plan_key: "creator-pro" }, headers: headers, as: :json

    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body.dig("error", "code")).to eq("idempotency_key_required")
  end
end
