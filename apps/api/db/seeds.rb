# frozen_string_literal: true

user = User.find_or_initialize_by(email: "dev@example.com")
user.name ||= "Dev"
if user.password_digest.blank?
  user.password = "dev1234"
end
user.save!

test_user = User.find_or_initialize_by(email: "test@gmail.com")
test_user.name ||= "Test User"
if test_user.password_digest.blank?
  test_user.password = "test123"
end
test_user.save!

# Create a default workspace for development
def to_handle(value)
  value.to_s.strip.downcase.gsub(/[^a-z0-9]+/, "-").gsub(/\A-+|-+\z/, "")
end

workspace = Workspace.find_or_create_by!(id: "00000000-0000-0000-0000-000000000000") do |w|
  w.name = test_user.name
end

workspace_name = ENV["SEED_WORKSPACE_NAME"].presence || test_user.name
workspace_handle = ENV["SEED_WORKSPACE_HANDLE"].presence || to_handle(workspace_name)
workspace.name = workspace_name
workspace.handle = workspace_handle

if workspace.respond_to?(:profile)
  profile = workspace.profile || {}
  if profile.blank?
    workspace.profile = {
      "display_name" => workspace.name,
      "bio" => "",
      "avatar_url" => "",
      "links" => [],
      "navigation" => {
        "showProducts" => true,
        "showPosts" => true,
        "showLinks" => true,
        "showRecommendations" => true
      },
      "design" => {
        "accentColor" => "#48b5fe",
        "textColor" => "#50505A",
        "buttonTextColor" => "#FFFFFF",
        "headingFont" => "Inter",
        "headingWeight" => "Normal",
        "headingLineHeight" => 1,
        "bodyFont" => "Open Sans",
        "bodyWeight" => "Normal",
        "bodyLineHeight" => 1,
        "customCss" => ""
      },
      "posts" => {
        "enabled" => true,
        "featuredPost" => "newest",
        "visibility" => "anyone"
      },
      "products" => {
        "enabled" => true,
        "products" => []
      },
      "recommendations" => {
        "enabled" => true,
        "creators" => []
      },
      "signup" => {
        "sendConfirmationEmail" => true,
        "redirectType" => "url",
        "redirectUrl" => "https://app.kit.com/confirm-subscription",
        "autoConfirm" => false
      }
    }
  else
    profile["display_name"] = workspace.name
    profile["displayName"] = workspace.name
    workspace.profile = profile
  end
end

workspace.save!

# Add user to workspace
WorkspaceMembership.find_or_create_by!(workspace: workspace, user: user) do |m|
  m.role = "owner"
end

WorkspaceMembership.find_or_create_by!(workspace: workspace, user: test_user) do |m|
  m.role = "member"
end

# Seed forms and landing pages (seed data)
document_stub = { "type" => "doc", "content" => [] }

def tiptap_heading(text, level: 2)
  { "type" => "heading", "attrs" => { "level" => level }, "content" => [{ "type" => "text", "text" => text }] }
end

def tiptap_paragraph(text)
  { "type" => "paragraph", "content" => [{ "type" => "text", "text" => text }] }
end

def template_document(block_labels, intro: "Template starter copy.")
  content = []
  block_labels.each do |label|
    content << tiptap_heading(label)
    content << tiptap_paragraph(intro)
  end
  { "type" => "doc", "content" => content }
end

forms_seed = [
  { name: "Newsletter popup", status: "published", display_mode: "modal" },
  { name: "Blog footer form", status: "published", display_mode: "inline" },
  { name: "Blog footer form - Business", status: "draft", display_mode: "inline" },
  { name: "Blog footer form - Content creation", status: "published", display_mode: "inline" },
  { name: "Blog footer form - Design", status: "published", display_mode: "inline" },
  { name: "Workshop RSVP", status: "draft", display_mode: "inline" },
  { name: "Course opt-in", status: "published", display_mode: "slide-in" }
]

landing_pages_seed = [
  { name: "Album Release Landing Page", status: "draft" },
  { name: "Creator starter kit", status: "published" },
  { name: "Auckland workshop waitlist", status: "published" },
  { name: "Auckland personal brand workshop coming soon", status: "draft" }
]

forms = forms_seed.map do |attrs|
  form = Form.find_or_initialize_by(workspace: workspace, name: attrs[:name])
  form.assign_attributes(
    status: attrs[:status],
    display_mode: attrs[:display_mode],
    document: form.document.presence || document_stub,
    settings: form.settings.presence || {},
    published_at: attrs[:status] == "published" ? Time.current : nil
  )
  form.save!
  form
end

default_from_address = "#{test_user.name} <#{test_user.email}>"
forms.each do |form|
  settings = form.settings || {}
  incentive = settings["incentive"] || {}
  incentive["fromAddress"] = default_from_address
  settings["incentive"] = incentive
  form.update!(settings: settings)
end

landing_pages = landing_pages_seed.map do |attrs|
  page = LandingPage.find_or_initialize_by(workspace: workspace, name: attrs[:name])
  page.assign_attributes(
    status: attrs[:status],
    document: page.document.presence || document_stub,
    thank_you_document: page.thank_you_document.presence || document_stub,
    settings: page.settings.presence || {},
    published_at: attrs[:status] == "published" ? Time.current : nil
  )
  page.save!
  page
end

template_seed = [
  {
    type: "landing_page",
    category: "Video",
    name: "Creator Spotlight",
    thumbnail_url: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=80",
    document: template_document(["Hero section", "Text block", "Image block", "Signup form"], intro: "Highlight the key value and CTA.")
  },
  {
    type: "landing_page",
    category: "Newsletter",
    name: "Weekly Dispatch",
    thumbnail_url: "https://images.unsplash.com/photo-1455849318743-b2233052fcff?auto=format&fit=crop&w=900&q=80",
    document: template_document(["Hero section", "Text block", "Signup form"], intro: "Introduce your newsletter and set expectations.")
  },
  {
    type: "landing_page",
    category: "Event",
    name: "Workshop RSVP",
    thumbnail_url: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=900&q=80",
    document: template_document(["Hero section", "Features grid", "Signup form"], intro: "Outline the session and secure RSVPs.")
  },
  {
    type: "form",
    category: "Inline",
    name: "Inline Signup",
    thumbnail_url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80",
    document: template_document(["Text block", "Signup form"], intro: "Short copy with a single call to action.")
  },
  {
    type: "form",
    category: "Modal",
    name: "Popup Lead Magnet",
    thumbnail_url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=900&q=80",
    document: template_document(["Hero section", "Signup form"], intro: "Emphasize the offer and capture emails.")
  },
  {
    type: "form",
    category: "Slide in",
    name: "Slide-in Capture",
    thumbnail_url: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=900&q=80",
    document: template_document(["Text block", "Signup form"], intro: "Subtle callout for engaged readers.")
  },
  {
    type: "form",
    category: "Sticky bar",
    name: "Sticky Bar Prompt",
    thumbnail_url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
    document: template_document(["Text block", "Signup form"], intro: "Persistent CTA with minimal friction.")
  },
  {
    type: "email",
    category: "Welcome",
    name: "Creator Welcome",
    thumbnail_url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80",
    document: {
      "subject" => "Welcome to the community",
      "body" => {
        "type" => "doc",
        "content" => [
          tiptap_heading("Welcome to the community", level: 1),
          tiptap_paragraph("Thanks for joining. Here is what to expect next."),
          tiptap_paragraph("Reply with what you are building so I can tailor future updates.")
        ]
      }
    }
  },
  {
    type: "email",
    category: "Newsletter",
    name: "Weekly Digest",
    thumbnail_url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80",
    document: {
      "subject" => "This week: launches, lessons, and quick wins",
      "body" => {
        "type" => "doc",
        "content" => [
          tiptap_heading("Weekly creator digest", level: 2),
          tiptap_paragraph("Here are the highlights from this week."),
          tiptap_paragraph("Growth recap, launch notes, and a resource you can use today.")
        ]
      }
    }
  },
  {
    type: "email",
    category: "Launch",
    name: "Product Launch",
    thumbnail_url: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=900&q=80",
    document: {
      "subject" => "It is live: The Creator Sprint is open",
      "body" => {
        "type" => "doc",
        "content" => [
          tiptap_heading("The Creator Sprint is live", level: 1),
          tiptap_paragraph("A focused 5-day sprint for creators who want momentum."),
          tiptap_paragraph("Spots are limited. Grab your seat today.")
        ]
      }
    }
  }
]

template_seed.each do |attrs|
  template = Template.find_or_initialize_by(
    name: attrs[:name],
    type: attrs[:type],
    category: attrs[:category]
  )
  template.assign_attributes(
    workspace: nil,
    thumbnail_url: attrs[:thumbnail_url],
    document: attrs[:document]
  )
  template.save!
end

# Seed grow analytics rollups (last 30 days)
rng = Random.new(42)
start_date = Date.current - 29
days = (start_date..Date.current).to_a
now = Time.current

rollups = []
form_daily = Hash.new { |h, k| h[k] = { subs: 0, visits: 0 } }
page_daily = Hash.new { |h, k| h[k] = { subs: 0, visits: 0 } }

forms.each_with_index do |form, index|
  base = 5 + (index * 3)
  days.each do |day|
    subs = [base + rng.rand(-2..6), 0].max
    visits = subs * rng.rand(5..12)
    form_daily[day][:subs] += subs
    form_daily[day][:visits] += visits

    rollups << {
      workspace_id: workspace.id,
      day: day,
      metric: "content_subscribers",
      dimensions: { "content_type" => "form", "content_id" => form.id },
      value: subs,
      created_at: now
    }
    rollups << {
      workspace_id: workspace.id,
      day: day,
      metric: "content_visitors",
      dimensions: { "content_type" => "form", "content_id" => form.id },
      value: visits,
      created_at: now
    }
  end
end

landing_pages.each_with_index do |page, index|
  base = 3 + (index * 2)
  days.each do |day|
    subs = [base + rng.rand(-1..4), 0].max
    visits = subs * rng.rand(6..14)
    page_daily[day][:subs] += subs
    page_daily[day][:visits] += visits

    rollups << {
      workspace_id: workspace.id,
      day: day,
      metric: "content_subscribers",
      dimensions: { "content_type" => "landing_page", "content_id" => page.id },
      value: subs,
      created_at: now
    }
    rollups << {
      workspace_id: workspace.id,
      day: day,
      metric: "content_visitors",
      dimensions: { "content_type" => "landing_page", "content_id" => page.id },
      value: visits,
      created_at: now
    }
  end
end

days.each_with_index do |day, idx|
  # Add a small spike to mimic organic growth
  form_subs = form_daily[day][:subs] + (idx == 20 ? 40 : 0)
  page_subs = page_daily[day][:subs] + (idx == 22 ? 25 : 0)

  rollups << {
    workspace_id: workspace.id,
    day: day,
    metric: "grow_subscribers",
    dimensions: { "content_type" => "form" },
    value: form_subs,
    created_at: now
  }
  rollups << {
    workspace_id: workspace.id,
    day: day,
    metric: "grow_visitors",
    dimensions: { "content_type" => "form" },
    value: form_daily[day][:visits],
    created_at: now
  }
  rollups << {
    workspace_id: workspace.id,
    day: day,
    metric: "grow_subscribers",
    dimensions: { "content_type" => "landing_page" },
    value: page_subs,
    created_at: now
  }
  rollups << {
    workspace_id: workspace.id,
    day: day,
    metric: "grow_visitors",
    dimensions: { "content_type" => "landing_page" },
    value: page_daily[day][:visits],
    created_at: now
  }
end

if rollups.any?
  DailyRollup.upsert_all(rollups, unique_by: :index_daily_rollups_unique)
end

# Seed subscribers, tags, products, purchases, and broadcast history
subscriber_attrs = [
  { email: "nathan@kit.com", first_name: "Nathan", last_name: "Barry", status: "active" },
  { email: "nathan+test@kit.com", first_name: "Nathan", last_name: "Test", status: "active" },
  { email: "alice@example.com", first_name: "Alice", last_name: "Wong", status: "active" },
  { email: "bob@example.com", first_name: "Bob", last_name: "Smith", status: "unsubscribed" },
  { email: "charlie@test.com", first_name: "Charlie", last_name: "Nguyen", status: "active" }
]

subscribers = subscriber_attrs.map do |attrs|
  subscriber = Subscriber.find_or_initialize_by(workspace: workspace, email: attrs[:email])
  subscriber.assign_attributes(
    first_name: attrs[:first_name],
    last_name: attrs[:last_name],
    status: attrs[:status],
    signup_source: "import",
    custom_fields: subscriber.custom_fields.presence || {},
    utm: subscriber.utm.presence || {}
  )
  subscriber.save!
  subscriber
end

tags_seed = [
  { name: "Newsletter", color: "#48b5fe" },
  { name: "Course: Design 101", color: "#22c55e" },
  { name: "Lead Magnet: Ebook", color: "#f59e0b" },
  { name: "Customer", color: "#6366f1" }
]

tags = tags_seed.map do |attrs|
  tag = Tag.find_or_initialize_by(workspace: workspace, name: attrs[:name])
  tag.color = attrs[:color]
  tag.created_at ||= Time.current
  tag.save!
  tag
end

segments_seed = [
  {
    name: "Active Subscribers",
    rules: { "op" => "and", "rules" => [{ "field" => "status", "operator" => "equals", "value" => "active" }] },
    estimated_count: subscribers.length - 1
  },
  {
    name: "Recent Signups",
    rules: { "op" => "and", "rules" => [{ "field" => "created_at", "operator" => "after", "value" => (Date.current - 30).iso8601 }] },
    estimated_count: subscribers.length
  }
]

segments_seed.each do |attrs|
  segment = Segment.find_or_initialize_by(workspace: workspace, name: attrs[:name])
  segment.rules = attrs[:rules]
  segment.estimated_count = attrs[:estimated_count]
  segment.created_at ||= Time.current
  segment.updated_at ||= Time.current
  segment.save!
end

SubscriberTag.find_or_create_by!(subscriber: subscribers[0], tag: tags[0])
SubscriberTag.find_or_create_by!(subscriber: subscribers[1], tag: tags[0])
SubscriberTag.find_or_create_by!(subscriber: subscribers[2], tag: tags[2])
SubscriberTag.find_or_create_by!(subscriber: subscribers[3], tag: tags[1])
SubscriberTag.find_or_create_by!(subscriber: subscribers[4], tag: tags[3])

products_seed = [
  { name: "Creator OS Bundle", price_cents: 24900 },
  { name: "Launch Workshop", price_cents: 9900 }
]

products = products_seed.map do |attrs|
  product = Product.find_or_initialize_by(workspace: workspace, name: attrs[:name])
  product.assign_attributes(
    status: "active",
    price_cents: attrs[:price_cents],
    currency: "USD",
    created_at: product.created_at || Time.current
  )
  product.save!
  product
end

purchases_seed = [
  { product: products[0], subscriber: subscribers[0], amount_cents: 24900, occurred_at: 2.days.ago },
  { product: products[1], subscriber: subscribers[2], amount_cents: 9900, occurred_at: 15.days.ago }
]

purchases_seed.each do |attrs|
  Purchase.find_or_create_by!(
    workspace: workspace,
    product: attrs[:product],
    subscriber: attrs[:subscriber],
    amount_cents: attrs[:amount_cents],
    currency: "USD",
    occurred_at: attrs[:occurred_at]
  ) do |purchase|
    purchase.created_at = attrs[:occurred_at]
  end
end

broadcasts_seed = [
  { name: "Weekly digest - Issue 42", subject: "Weekly digest - Issue 42", status: "sent", sent_at: 5.days.ago },
  { name: "Creator starter kit", subject: "Creator starter kit", status: "sent", sent_at: 10.days.ago },
  { name: "New workshop invite", subject: "New workshop invite", status: "sent", sent_at: 20.days.ago }
]

broadcasts = broadcasts_seed.map do |attrs|
  broadcast = Broadcast.find_or_initialize_by(workspace: workspace, name: attrs[:name])
  broadcast.assign_attributes(
    subject: attrs[:subject],
    status: attrs[:status],
    document: broadcast.document.presence || document_stub,
    sent_at: attrs[:sent_at],
    created_at: broadcast.created_at || attrs[:sent_at] || Time.current
  )
  broadcast.save!
  broadcast
end

broadcasts.each_with_index do |broadcast, index|
  recipients = subscribers.sample(3)
  send_batch = BroadcastSendBatch.find_or_initialize_by(
    workspace: workspace,
    broadcast: broadcast,
    audience: { "type" => "all" }
  )
  send_batch.assign_attributes(
    status: "sent",
    total_recipients: recipients.length,
    sent_count: recipients.length,
    failed_count: 0,
    created_at: send_batch.created_at || (broadcast.sent_at || Time.current)
  )
  send_batch.save!

  recipients.each do |subscriber|
    BroadcastRecipient.find_or_create_by!(
      send_batch: send_batch,
      subscriber: subscriber,
      email: subscriber.email,
      status: "sent",
      created_at: send_batch.created_at
    )
  end
end

# Seed recommendations and rollups
recommendations_seed = [
  { name: "Design.dev", url: "https://design.dev", status: "active" },
  { name: "Motion Hatch", url: "https://motionhatch.com", status: "active" },
  { name: "Meaningful Creations", url: "https://meaningfulcreations.com", status: "active" }
]

recommendations = recommendations_seed.map do |attrs|
  recommendation = Recommendation.find_or_initialize_by(
    workspace: workspace,
    recommended_creator_name: attrs[:name]
  )
  recommendation.assign_attributes(
    recommended_creator_url: attrs[:url],
    status: attrs[:status],
    created_at: recommendation.created_at || Time.current
  )
  recommendation.save!
  recommendation
end

recommendation_rollups = []
recommendations.each_with_index do |recommendation, index|
  base = 20 + (index * 6)
  days.each do |day|
    views = base + rng.rand(0..15)
    subs = (views * rng.rand(15..35) / 100.0).round
    recommendation_rollups << {
      workspace_id: workspace.id,
      day: day,
      metric: "recommendation_views",
      dimensions: { "content_type" => "recommendation", "content_id" => recommendation.id },
      value: views,
      created_at: now
    }
    recommendation_rollups << {
      workspace_id: workspace.id,
      day: day,
      metric: "recommendation_subscribers",
      dimensions: { "content_type" => "recommendation", "content_id" => recommendation.id },
      value: subs,
      created_at: now
    }
  end
end

days.each do |day|
  recommendation_rollups << {
    workspace_id: workspace.id,
    day: day,
    metric: "recommendation_recommending_me",
    dimensions: {},
    value: rng.rand(18..30),
    created_at: now
  }
end

if recommendation_rollups.any?
  DailyRollup.upsert_all(recommendation_rollups, unique_by: :index_daily_rollups_unique)
end

# Seed the first activation experiment and one canonical eligibility event so the
# local API runtime can exercise assignment, exposure, conversion, and readout.
activation_flag = FeatureFlag.find_or_initialize_by(key: "activation-checklist-v1-enabled")
activation_flag.assign_attributes(enabled: true, kill_switch: false, rules: {})
activation_flag.save!

activation_experiment = Experiment.find_or_initialize_by(key: "activation-checklist-v1")
activation_experiment.assign_attributes(
  name: "Activation checklist",
  hypothesis: "A guided checklist increases first capture publication within 24 hours.",
  status: "running",
  unit_type: "workspace",
  feature_flag_key: activation_flag.key,
  metric_contract_key: "activation.capture_published_24h",
  allocation_version: activation_experiment.allocation_version.presence || 1,
  minimum_sample_size: 20,
  eligibility_event_name: "workspace_created",
  conversion_event_name: "capture_published",
  attribution_window_hours: 24,
  exclude_prior_conversion: true,
  starts_at: activation_experiment.starts_at || 1.minute.ago,
  ends_at: nil
)
activation_experiment.save!

[
  {
    key: "control",
    name: "Current dashboard",
    allocation_weight: 5_000,
    control: true,
    configuration: {}
  },
  {
    key: "treatment",
    name: "Guided activation checklist",
    allocation_weight: 5_000,
    control: false,
    configuration: { "component" => "activation_checklist" }
  }
].each do |attributes|
  variant = activation_experiment.experiment_variants.find_or_initialize_by(key: attributes[:key])
  variant.assign_attributes(attributes.except(:key))
  variant.save!
end

unless Event.exists?(workspace: workspace, event_type: "workspace_created")
  IngestEventJob.perform_now(
    event_id: Measurement::EventId.deterministic("seed", workspace.id, "workspace_created"),
    workspace_id: workspace.id,
    event_name: "workspace_created",
    occurred_at: Time.current,
    source: "seed",
    subject_type: "workspace",
    subject_id: workspace.id,
    properties: { internal_test_workspace: true }
  )
end

retention_flag = FeatureFlag.find_or_initialize_by(key: "retention-nudge-v1-enabled")
retention_flag.assign_attributes(enabled: true, kill_switch: false, rules: {})
retention_flag.save!

retention_experiment = Experiment.find_or_initialize_by(key: "retention-nudge-v1")
retention_experiment.assign_attributes(
  name: "Return-to-publishing nudge",
  hypothesis: "A focused return path increases meaningful reactivation within 14 days.",
  status: "running",
  unit_type: "workspace",
  feature_flag_key: retention_flag.key,
  metric_contract_key: "retention.creator_reactivated_14d",
  allocation_version: retention_experiment.allocation_version.presence || 1,
  minimum_sample_size: 20,
  eligibility_event_name: "creator_became_at_risk",
  conversion_event_name: "creator_reactivated",
  attribution_window_hours: 336,
  exclude_prior_conversion: false,
  starts_at: retention_experiment.starts_at || 1.minute.ago,
  ends_at: nil
)
retention_experiment.save!

[
  { key: "control", name: "Current return experience", allocation_weight: 5_000, control: true },
  { key: "treatment", name: "Focused return nudge", allocation_weight: 5_000, control: false }
].each do |attributes|
  variant = retention_experiment.experiment_variants.find_or_initialize_by(key: attributes[:key])
  variant.assign_attributes(attributes.except(:key).merge(configuration: {}))
  variant.save!
end
