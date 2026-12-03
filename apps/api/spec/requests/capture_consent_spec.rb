# frozen_string_literal: true

require "rails_helper"
require "digest"
require "uri"

RSpec.describe "Capture consent", type: :request do
  include ActiveJob::TestHelper
  include ActiveSupport::Testing::TimeHelpers

  let(:workspace) { Workspace.create!(name: "Consent workspace") }
  let(:form) do
    workspace.forms.create!(name: "Dispatch", status: "published", display_mode: "inline",
      document: { type: "doc", content: [] })
  end
  let(:address) { "reader-#{SecureRandom.hex(8)}@example.test" }
  let(:confirmation_path) { "/v1/public/subscribers/confirm" }
  let(:submission_path) { "/v1/forms/#{form.id}/submissions" }

  it "keeps an opt-in pending through link previews and confirms it once on submission" do
    perform_enqueued_jobs do
      post submission_path, params: { email: address }, as: :json
    end
    expect(response).to have_http_status(:accepted)
    subscriber = workspace.subscribers.find_by!(email: address)
    expect(subscriber).to be_pending_confirmation
    expect(ActionMailer::Base.deliveries.last.to).to eq([address])
    link = ActionMailer::Base.deliveries.last.body.decoded[%r{http\S+}]
    token = URI.decode_www_form(URI.parse(link).query).to_h.fetch("token")
    claims = Rails.application.message_verifier(:capture_confirmation).verified(token, purpose: :capture_opt_in)
    expect(claims.fetch("address_hmac")).not_to eq(Digest::SHA256.hexdigest(address))
    expect(claims).not_to have_key("address")

    get confirmation_path, params: { token: token }
    expect(response).to have_http_status(:ok)
    expect(response.headers["Cache-Control"]).to include("no-store")
    expect(response.headers["Content-Security-Policy"]).to include("form-action 'self'")
    expect(response.body).to include('name="viewport"', "Confirm your subscription")
    expect(subscriber.reload).to be_pending_confirmation
    expect(subscriber.confirmed_at).to be_nil

    post confirmation_path, params: { token: token }
    expect(response).to have_http_status(:ok)
    expect(subscriber.reload).to be_active
    expect(subscriber.confirmed_at).to be_within(1.second).of(Time.current)
    expect(subscriber.confirmation_submission_id).to eq(form.form_submissions.sole.id)
    confirmed_at = subscriber.confirmed_at
    travel 1.minute do
      post confirmation_path, params: { token: token }
      expect(response).to have_http_status(:ok)
      expect(response.body).to include("Subscription already confirmed")
      expect(subscriber.reload.confirmed_at).to eq(confirmed_at)
    end
  end

  it "honors a capture explicitly configured for immediate opt-in" do
    form.update!(settings: { incentive: { enabled: true, autoConfirm: true } })
    expect do
      post submission_path, params: { email: address }, as: :json
    end.not_to have_enqueued_mail(CaptureConfirmationMailer, :confirmation)
    expect(response).to have_http_status(:accepted)
    subscriber = workspace.subscribers.find_by!(email: address)
    expect(subscriber).to be_active
    expect(subscriber.confirmed_at).to be_nil
  end

  it "delivers sanitized creator-written incentive mail with the signed confirmation button" do
    form.update!(settings: {
      incentive: {
        enabled: true,
        subject: "Your Dispatch resource\r\nFor new readers",
        body: '<p>Here is your <strong>reading list</strong>.</p><img src="https://images.example.test/pixel.png">',
        fromAddress: "unverified@example.test",
        button: { text: "Unlock the list", url: "https://external.example.test" }
      }
    })

    perform_enqueued_jobs { post submission_path, params: { email: address }, as: :json }
    expect(response).to have_http_status(:accepted)
    mail = ActionMailer::Base.deliveries.last
    expect(mail.subject).to eq("Your Dispatch resource For new readers")
    expect(mail.from).not_to include("unverified@example.test")
    expect(mail.html_part.body.decoded).to include("<strong>reading list</strong>", "Unlock the list")
    expect(mail.html_part.body.decoded).not_to include("<img", "external.example.test")
    expect(mail.text_part.body.decoded).to include("Here is your reading list.")

    post confirmation_path, params: { token: mail_token(mail) }
    expect(response).to have_http_status(:ok)
    expect(form.form_submissions.sole.confirmed_at).to be_present
  end

  it "lets an active subscriber verify a new capture once before applying selected published tags" do
    subscriber = workspace.subscribers.create!(email: address, confirmed_at: 2.days.ago)
    baseline = workspace.tags.create!(name: "Original")
    reader_group = workspace.tags.create!(name: "Weekly readers")
    unpublished = workspace.tags.create!(name: "Internal")
    foreign_tag = Workspace.create!(name: "Other").tags.create!(name: "Other")
    subscriber.tags << baseline
    original_confirmation = subscriber.confirmed_at
    form.update!(settings: tagged_capture([reader_group.id, foreign_tag.id]).merge(
      incentive: { enabled: true, subject: "Your new topic resource", body: "<p>Thanks for choosing a topic.</p>" }
    ))

    perform_enqueued_jobs do
      expect do
        2.times do
          post submission_path, params: { email: address, tag_ids: [reader_group.id, unpublished.id, foreign_tag.id] }, as: :json
          expect(response).to have_http_status(:accepted)
        end
      end.to change { ActionMailer::Base.deliveries.count }.by(1)
    end
    expect(subscriber.reload).to be_active
    expect(subscriber.tags).to contain_exactly(baseline)
    expect(form.form_submissions.sole.selected_tag_ids).to eq([reader_group.id])
    verification = ActionMailer::Base.deliveries.last
    expect(verification.subject).to eq("Your new topic resource")
    token = mail_token(verification)

    get confirmation_path, params: { token: token }
    expect(response).to have_http_status(:ok)
    expect(subscriber.tags.reload).to contain_exactly(baseline)
    post confirmation_path, params: { token: token }
    expect(response).to have_http_status(:ok)
    expect(subscriber.tags.reload).to contain_exactly(baseline, reader_group)
    expect(subscriber.reload.confirmed_at).to eq(original_confirmation)
    capture_proof = form.form_submissions.sole.confirmed_at
    expect(capture_proof).to be_present

    expect do
      post confirmation_path, params: { token: token }
      expect(response.body).to include("Subscription already confirmed")
      expect(form.form_submissions.sole.confirmed_at).to eq(capture_proof)
    end.not_to change(SubscriberTag, :count)
    expect do
      post submission_path, params: { email: address, tag_ids: [reader_group.id] }, as: :json
    end.not_to have_enqueued_mail(CaptureConfirmationMailer, :capture_verification)
  end

  it "does not apply pending selections removed from the current published form" do
    tag = workspace.tags.create!(name: "Weekly readers")
    form.update!(settings: tagged_capture([tag.id]))
    post submission_path, params: { email: address, tag_ids: [tag.id] }, as: :json
    subscriber = workspace.subscribers.sole
    expect(subscriber).to be_pending_confirmation
    expect(subscriber.tags).to be_empty
    form.update!(settings: tagged_capture([]))

    post confirmation_path, params: { token: Captures::Consent.issue(subscriber) }
    expect(response).to have_http_status(:ok)
    expect(subscriber.reload).to be_active
    expect(subscriber.tags).to be_empty
  end

  it "redirects from a confirmed landing page to its authored public thank-you view" do
    landing = workspace.landing_pages.create!(name: "Welcome", status: "published",
      document: { type: "doc", content: [] }, settings: {
        general: { successAction: "redirect_thank_you" },
        editor: { thankYouBlocks: ["hero"], thankYouContent: { hero: { headline: "Thanks for reading" } } }
      })
    post "/v1/landing_pages/#{landing.id}/submissions", params: { email: address }, as: :json
    token = Captures::Consent.issue(workspace.subscribers.sole)

    post confirmation_path, params: { token: token }
    expect(response).to have_http_status(:see_other)
    expect(URI.parse(response.location).request_uri).to eq("#{landing.public_url}?view=thank-you")
    expect(response.headers["Referrer-Policy"]).to eq("no-referrer")

    post confirmation_path, params: { token: token }
    expect(response).to have_http_status(:ok)
    expect(response.body).to include("Subscription already confirmed")
  end

  it "restricts configured incentive redirects to canonical published pages in the source workspace" do
    document = { type: "doc", content: [] }
    same_workspace = workspace.landing_pages.create!(name: "Thanks", status: "published", document: document)
    other_workspace = Workspace.create!(name: "Other").landing_pages.create!(name: "Thanks", status: "published", document: document)
    ["https://external.example.test#{same_workspace.public_url}", other_workspace.public_url, same_workspace.public_url].each do |destination|
      form.update!(settings: { incentive: { enabled: true, redirectType: "url", redirectUrl: destination } })
      email = "redirect-#{SecureRandom.hex(8)}@example.test"
      post submission_path, params: { email: email }, as: :json
      subscriber = workspace.subscribers.find_by!(email: email)
      post confirmation_path, params: { token: Captures::Consent.issue(subscriber) }

      if destination == same_workspace.public_url
        expect(response).to have_http_status(:see_other)
        expect(URI.parse(response.location).path).to eq(same_workspace.public_url)
      else
        expect(response).to have_http_status(:ok)
        expect(response.location).to be_nil
      end
    end
  end

  it "requires fresh proof when an unsubscribed reader signs up through an immediate opt-in form" do
    form.update!(settings: { incentive: { enabled: false, autoConfirm: true } })
    subscriber = workspace.subscribers.create!(email: address, status: "unsubscribed", first_name: "Saved",
      confirmation_requested_at: 1.minute.ago, confirmed_at: 30.seconds.ago)
    old_token = Captures::Consent.issue(subscriber)

    expect do
      post submission_path, params: { email: address, first_name: "Replacement" }, as: :json
    end.to have_enqueued_mail(CaptureConfirmationMailer, :confirmation).once
    expect(response).to have_http_status(:accepted)
    expect(subscriber.reload).to have_attributes(status: "pending_confirmation", first_name: "Saved", confirmed_at: nil,
      confirmation_submission_id: form.form_submissions.sole.id)

    post confirmation_path, params: { token: old_token }
    expect(response).to have_http_status(:unprocessable_content)
    post confirmation_path, params: { token: Captures::Consent.issue(subscriber) }
    expect(response).to have_http_status(:ok)
    expect(subscriber.reload).to be_active
  end

  it "returns the same acceptance response for a bounced address without signing it up again" do
    form.update!(settings: { incentive: { enabled: false, autoConfirm: true } })
    bounced = workspace.subscribers.create!(email: address, status: "bounced")

    expect do
      post submission_path, params: { email: address }, as: :json
    end.not_to have_enqueued_mail(CaptureConfirmationMailer, :confirmation)
    expect(response).to have_http_status(:accepted)
    expect(bounced.reload).to be_bounced
    expect(form.form_submissions).to be_empty
    expect(workspace.daily_rollups).to be_empty
  end

  it "accepts an unexpired signed confirmation issued before address HMACs were introduced" do
    subscriber = workspace.subscribers.create!(email: address, status: "pending_confirmation", confirmation_requested_at: 1.minute.ago)
    token = Rails.application.message_verifier(:capture_confirmation).generate({
      "id" => subscriber.id, "address" => Digest::SHA256.hexdigest(address),
      "requested_at" => Captures::Consent.request_version(subscriber)
    }, purpose: :capture_opt_in, expires_in: 48.hours)

    post confirmation_path, params: { token: token }
    expect(response).to have_http_status(:ok)
    expect(subscriber.reload).to be_active
    expect(subscriber.confirmed_at).to be_present
  end

  it "caps confirmation emails per address across workspaces" do
    limit = Captures::Limits::CONFIRMATIONS_PER_ADDRESS
    captures = (limit + 1).times.map do |index|
      site = Workspace.create!(name: "Confirmation cap #{index}")
      site.forms.create!(name: "Dispatch", status: "published", display_mode: "inline", document: { type: "doc", content: [] })
    end

    expect do
      captures.each do |capture|
        post "/v1/forms/#{capture.id}/submissions", params: { email: address }, as: :json
        expect(response).to have_http_status(:accepted)
      end
    end.to have_enqueued_mail(CaptureConfirmationMailer, :confirmation).exactly(limit).times
    expect(captures.last.workspace.subscribers.sole).to have_attributes(status: "pending_confirmation", confirmation_requested_at: nil)
  end

  it "silently drops honeypots and throttles repeated submissions by capture and request IP" do
    landing = workspace.landing_pages.create!(name: "Welcome", status: "published", document: { type: "doc", content: [] })
    landing_path = "/v1/landing_pages/#{landing.id}/submissions"
    [submission_path, landing_path].each do |path|
      post path, params: { email: address, website: "automated entry" }, as: :json
      expect(response).to have_http_status(:accepted)
    end
    expect(workspace.subscribers).to be_empty
    expect(form.form_submissions).to be_empty
    expect(landing.form_submissions).to be_empty

    ip = { "REMOTE_ADDR" => "192.0.2.12" }
    Captures::Limits::SUBMISSION_LIMIT.times do
      post submission_path, params: { email: "invalid" }, as: :json, env: ip
      expect(response).to have_http_status(:bad_request)
    end
    post submission_path, params: { email: address }, as: :json, env: ip
    expect(response).to have_http_status(:too_many_requests)
    expect(Integer(response.headers.fetch("Retry-After"))).to be_between(1, Captures::Limits::SUBMISSION_WINDOW.to_i)
    expect(workspace.subscribers).to be_empty

    post landing_path, params: { email: address }, as: :json, env: ip
    expect(response).to have_http_status(:accepted)
    post submission_path, params: { email: address }, as: :json, env: { "REMOTE_ADDR" => "192.0.2.13" }
    expect(response).to have_http_status(:accepted)
    expect(landing.form_submissions.count).to eq(1)
    expect(form.form_submissions.count).to eq(1)
    subscriber = workspace.subscribers.sole
    expect(subscriber.confirmation_submission_id).to eq(landing.form_submissions.sole.id)
    expect(subscriber.confirmed_at).to be_nil
  end

  it "preserves suppression on operator upsert and binds renewed consent to the latest request" do
    owner = create_user
    add_membership(user: owner, workspace: workspace)
    headers = bearer_headers(user: owner, workspace: workspace)
    subscriber = workspace.subscribers.create!(email: address, status: "unsubscribed",
      confirmation_requested_at: 1.minute.ago)
    expired_request = Captures::Consent.issue(subscriber)

    post "/v1/subscribers", params: { email: address, status: "active" }, headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    expect(subscriber.reload).to be_unsubscribed

    expect do
      post "/v1/subscribers/bulk", params: { action_type: "resubscribe", ids: [subscriber.id] },
        headers: headers, as: :json
    end.to have_enqueued_mail(CaptureConfirmationMailer, :confirmation)
    expect(response).to have_http_status(:ok)
    expect(subscriber.reload).to be_pending_confirmation

    post confirmation_path, params: { token: expired_request }
    expect(response).to have_http_status(:unprocessable_content)
    token = Captures::Consent.issue(subscriber)
    travel 49.hours do
      post confirmation_path, params: { token: token }
      expect(response).to have_http_status(:unprocessable_content)
    end
    expect(subscriber.reload).to be_pending_confirmation
  end

  def tagged_capture(ids)
    { editor: { content: { form: { fields: [{ type: "tags", tagIds: ids }] } } } }
  end

  def mail_token(mail)
    link = (mail.text_part || mail).body.decoded[%r{http\S+}]
    URI.decode_www_form(URI.parse(link).query).to_h.fetch("token")
  end
end
