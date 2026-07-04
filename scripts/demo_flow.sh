#!/usr/bin/env bash
set -euo pipefail

log() {
  printf "\n==> %s\n" "$*"
}

info() {
  printf "    %s\n" "$*"
}

warn() {
  printf "!! %s\n" "$*" >&2
}

die() {
  printf "\nERROR: %s\n" "$*" >&2
  exit 1
}

trap 'die "Command failed (line $LINENO): $BASH_COMMAND"' ERR

for bin in curl ruby; do
  command -v "$bin" >/dev/null 2>&1 || die "Missing dependency: $bin"
done

API_BASE_URL="${API_BASE_URL:-http://localhost:3001}"
if [[ "$API_BASE_URL" != */v1 ]]; then
  API_BASE_URL="${API_BASE_URL%/}/v1"
fi

HEALTH_URL="${HEALTH_URL:-${API_BASE_URL%/v1}/health}"

timestamp=$(date +%s)
run_suffix=$(printf "%03d" $((RANDOM % 1000)))
demo_users=(
  "charli.marie|Charli Marie"
  "nathan.barry|Nathan Barry"
  "alex.rivera|Alex Rivera"
  "sam.lee|Sam Lee"
  "maya.patel|Maya Patel"
  "jordan.kim|Jordan Kim"
  "olivia.chen|Olivia Chen"
  "liam.wright|Liam Wright"
  "sofia.nguyen|Sofia Nguyen"
  "diego.santos|Diego Santos"
  "harper.reed|Harper Reed"
  "amelia.brooks|Amelia Brooks"
  "isaac.morgan|Isaac Morgan"
  "zoe.taylor|Zoe Taylor"
  "evan.foster|Evan Foster"
  "riley.adams|Riley Adams"
  "luna.mitchell|Luna Mitchell"
  "noah.carter|Noah Carter"
  "scarlett.james|Scarlett James"
  "eli.thompson|Eli Thompson"
)
demo_index=$((RANDOM % ${#demo_users[@]}))
demo_entry="${demo_users[$demo_index]}"
demo_handle="${demo_entry%%|*}"
demo_name="${demo_entry#*|}"

USER_EMAIL="${USER_EMAIL:-${demo_handle}.${run_suffix}@kit.local}"
USER_PASSWORD="${USER_PASSWORD:-demo1234}"
USER_NAME="${USER_NAME:-${demo_name}}"
WORKSPACE_NAME="${WORKSPACE_NAME:-${demo_name} Workspace}"
WORKSPACE_HANDLE="${WORKSPACE_HANDLE:-${demo_handle//./-}-${run_suffix}}"
export USER_EMAIL USER_PASSWORD USER_NAME WORKSPACE_NAME WORKSPACE_HANDLE

json_value() {
  ruby -rjson -e 'data = JSON.parse(STDIN.read); value = data; ARGV.each do |key|
    if value.is_a?(Hash)
      value = value[key] || value[key.to_sym]
    elsif value.is_a?(Array)
      value = value[key.to_i]
    else
      value = nil
      break
    end
  end
  puts value.to_s' "$@"
}

api_json() {
  local method=$1
  local url=$2
  local data=${3-}
  if [[ $# -ge 3 ]]; then
    shift 3
  else
    shift 2
  fi

  local response status body
  if [[ -n "$data" ]]; then
    response=$(curl -sS -w "\n%{http_code}" -X "$method" "$url" \
      -H "Content-Type: application/json" "$@" -d "$data")
  else
    response=$(curl -sS -w "\n%{http_code}" -X "$method" "$url" "$@")
  fi

  status="${response##*$'\n'}"
  body="${response%$'\n'*}"

  if [[ "$status" -lt 200 || "$status" -ge 300 ]]; then
    echo "Request failed ($status): $method $url" >&2
    echo "$body" >&2
    exit 1
  fi

  echo "$body"
}

log "Demo flow configuration"
info "API: ${API_BASE_URL}"
info "Persona: ${USER_NAME}"
info "User: ${USER_EMAIL}"
info "Workspace: ${WORKSPACE_NAME} (${WORKSPACE_HANDLE})"

log "Health check"
api_json GET "$HEALTH_URL" >/dev/null
info "API is reachable"

log "Creating user"
user_payload=$(ruby -rjson -e 'puts({
  email: ENV["USER_EMAIL"],
  name: ENV["USER_NAME"],
  password: ENV["USER_PASSWORD"],
  password_confirmation: ENV["USER_PASSWORD"]
}.to_json)')
user_response=$(api_json POST "$API_BASE_URL/users" "$user_payload")
user_id=$(printf "%s" "$user_response" | json_value id)
info "User id: ${user_id}"

log "Logging in"
session_payload=$(ruby -rjson -e 'puts({
  email: ENV["USER_EMAIL"],
  password: ENV["USER_PASSWORD"]
}.to_json)')
session_response=$(api_json POST "$API_BASE_URL/sessions" "$session_payload")
session_user_id=$(printf "%s" "$session_response" | json_value data user id)
workspace_id=$(printf "%s" "$session_response" | json_value data workspaces 0 id)
workspace_handle=$(printf "%s" "$session_response" | json_value data workspaces 0 handle)

if [[ -n "$session_user_id" ]]; then
  user_id="$session_user_id"
fi

if [[ -z "$workspace_id" ]]; then
  log "Creating workspace"
  workspace_payload=$(ruby -rjson -e 'puts({
    name: ENV["WORKSPACE_NAME"],
    handle: ENV["WORKSPACE_HANDLE"]
  }.to_json)')
  workspace_response=$(api_json POST "$API_BASE_URL/workspaces" "$workspace_payload" -H "X-User-ID: $user_id")
  workspace_id=$(printf "%s" "$workspace_response" | json_value data id)
  workspace_handle=$(printf "%s" "$workspace_response" | json_value data handle)
  info "Workspace id: ${workspace_id}"
else
  info "Workspace id: ${workspace_id}"
fi

if [[ -z "$workspace_id" ]]; then
  echo "Workspace ID missing. Aborting." >&2
  exit 1
fi

if [[ -z "${workspace_handle}" ]]; then
  workspace_handle="${WORKSPACE_HANDLE}"
fi
info "Workspace handle: ${workspace_handle}"

workspace_header=(-H "X-Workspace-ID: ${workspace_id}")

log "Validating auth session"
current_response=$(api_json GET "$API_BASE_URL/auth/current" "" -H "X-User-ID: $user_id")
current_user_id=$(printf "%s" "$current_response" | json_value data user id)
if [[ -z "$current_user_id" || "$current_user_id" != "$user_id" ]]; then
  die "Auth validation failed (expected user ${user_id}, got ${current_user_id:-none})"
fi
info "Auth session verified"

log "Fetching sample images"
unsplash_response=$(api_json GET "$API_BASE_URL/unsplash/search?query=workspace&per_page=6" "" "${workspace_header[@]}")
lp_image_1=$(printf "%s" "$unsplash_response" | json_value data results 0 url)
lp_image_2=$(printf "%s" "$unsplash_response" | json_value data results 1 url)
lp_image_3=$(printf "%s" "$unsplash_response" | json_value data results 2 url)
lp_image_4=$(printf "%s" "$unsplash_response" | json_value data results 3 url)
lp_image_5=$(printf "%s" "$unsplash_response" | json_value data results 4 url)
if [[ -z "$lp_image_1" ]]; then
  die "Unsplash fixtures returned no images"
fi
if [[ -z "$lp_image_5" ]]; then
  lp_image_5="$lp_image_1"
fi
info "Sample images loaded"

log "Magic link auth (dev/test only)"
magic_payload=$(ruby -rjson -e 'puts({ email: ENV["USER_EMAIL"] }.to_json)')
magic_response=$(api_json POST "$API_BASE_URL/auth/magic_link" "$magic_payload")
magic_token=$(printf "%s" "$magic_response" | json_value debug_token)
magic_user_id=$(printf "%s" "$magic_response" | json_value debug_user_id)
if [[ -n "$magic_token" ]]; then
  info "Magic link token received"
  verify_payload=$(MAGIC_TOKEN="$magic_token" ruby -rjson -e 'puts({ token: ENV["MAGIC_TOKEN"] }.to_json)')
  api_json POST "$API_BASE_URL/auth/magic_link/verify" "$verify_payload" >/dev/null
  info "Magic link verified (user ${magic_user_id:-unknown})"
else
  warn "Magic link token not returned (expected in development/test only)"
fi

log "Updating workspace settings"
settings_payload=$(ruby -rjson -e 'puts({
  settings: {
    domain: { customDomain: "demo.kit.local", verified: true },
    seo: { title: "Kit Demo", description: "Weekly creator updates." },
    analytics: { googleAnalyticsId: "G-DEMO123", facebookPixelId: "1234567890" }
  }
}.to_json)')
api_json PATCH "$API_BASE_URL/settings" "$settings_payload" "${workspace_header[@]}" >/dev/null

log "Connecting integration (Stripe)"
integration_payload=$(ruby -rjson -e 'puts({
  integration: { credentials: { api_key: "demo_key" } }
}.to_json)')
api_json POST "$API_BASE_URL/integrations/stripe/connect" "$integration_payload" "${workspace_header[@]}" >/dev/null

log "Creating webhook endpoint"
webhook_payload=$(ruby -rjson -e 'puts({
  webhook_endpoint: {
    url: "https://example.com/webhooks/kit-demo",
    events: ["subscriber.created", "purchase.created"],
    status: "active"
  }
}.to_json)')
webhook_response=$(api_json POST "$API_BASE_URL/webhook_endpoints" "$webhook_payload" "${workspace_header[@]}")
webhook_id=$(printf "%s" "$webhook_response" | json_value data id)
info "Webhook endpoint id: ${webhook_id}"

log "Updating creator profile"
profile_payload=$(ruby -rjson -e 'puts({
  profile: {
    displayName: "Kit Demo Profile",
    bio: "Automations, newsletters, and launches in one place.",
    links: [
      { id: "1", title: "Visit kit.com", url: "https://kit.com", isEnabled: true }
    ]
  }
}.to_json)')
api_json PATCH "$API_BASE_URL/creator_profile" "$profile_payload" "${workspace_header[@]}" >/dev/null

log "Creating tags"
tag_payload=$(ruby -rjson -e 'puts({ name: "Newsletter" }.to_json)')
tag_response=$(api_json POST "$API_BASE_URL/tags" "$tag_payload" "${workspace_header[@]}")
tag_id=$(printf "%s" "$tag_response" | json_value data id)
tag_two_payload=$(ruby -rjson -e 'puts({ name: "Launches" }.to_json)')
tag_two_response=$(api_json POST "$API_BASE_URL/tags" "$tag_two_payload" "${workspace_header[@]}")
tag_id_two=$(printf "%s" "$tag_two_response" | json_value data id)
if [[ -z "$tag_id" || -z "$tag_id_two" ]]; then
  die "Tag creation failed"
fi
info "Tags created: ${tag_id}, ${tag_id_two}"

log "Creating landing page"
landing_payload=$(LP_IMAGE_1="$lp_image_1" LP_IMAGE_2="$lp_image_2" LP_IMAGE_3="$lp_image_3" LP_IMAGE_4="$lp_image_4" TAG_ID_ONE="$tag_id" TAG_ID_TWO="$tag_id_two" ruby -rjson -e 'content = {
  hero: {
    headline: "Launch a landing page that converts",
    subhead: "Capture new subscribers with a clean layout, strong offer, and focused CTA."
  },
  text: {
    body: "Share the value your audience gets when they subscribe. Keep the copy simple, direct, and aligned with your offer."
  },
  features: {
    items: [
      { title: "Clear promise", text: "Tell visitors exactly what they will learn each week." },
      { title: "Fast setup", text: "Build a page in minutes with ready-to-use blocks." },
      { title: "Measured results", text: "Track views, subscribers, and conversion rate." }
    ]
  },
  image: { url: ENV["LP_IMAGE_1"], alt: "Workspace hero image" },
  gallery: {
    layout: "grid",
    columns: 3,
    rounded: "small",
    crop: "square",
    images: [
      { url: ENV["LP_IMAGE_2"], alt: "Workspace gallery image 1", caption: "Behind the scenes", href: "https://kit.com" },
      { url: ENV["LP_IMAGE_3"], alt: "Workspace gallery image 2", caption: "Creator workspace", href: "https://kit.com" },
      { url: ENV["LP_IMAGE_4"], alt: "Workspace gallery image 3", caption: "Launch checklist", href: "https://kit.com" }
    ]
  },
  form: {
    ctaLabel: "Get the guide",
    fields: [
      { id: "first_name", label: "First name", type: "first_name", required: false, placeholder: "Ava" },
      { id: "last_name", label: "Last name", type: "last_name", required: false, placeholder: "Ng" },
      { id: "email", label: "Email address", type: "email", required: true, placeholder: "ava@example.com" },
      { id: "company", label: "Company", type: "custom", key: "company", placeholder: "Studio name" },
      {
        id: "topics",
        label: "Topics",
        type: "tags",
        selection: "multi",
        tagIds: [ENV["TAG_ID_ONE"], ENV["TAG_ID_TWO"]],
        tagOptions: [
          { id: ENV["TAG_ID_ONE"], name: "Newsletter" },
          { id: ENV["TAG_ID_TWO"], name: "Launches" }
        ]
      }
    ]
  },
  testimonials: {
    items: [
      { quote: "We doubled our list in two weeks with this page.", name: "Maya Patel", role: "Creator" },
      { quote: "Setup was simple and the design feels premium.", name: "Jordan Kim", role: "Founder" }
    ]
  },
  social: {
    heading: "Follow along",
    platforms: [
      { label: "YouTube", url: "https://kit.com" },
      { label: "Instagram", url: "https://kit.com" },
      { label: "X", url: "https://kit.com" }
    ]
  },
  links: {
    heading: "Helpful links",
    items: [
      { label: "Start here", url: "https://kit.com" },
      { label: "Creator resources", url: "https://kit.com" }
    ]
  },
  newsletter: {
    heading: "Recent issues",
    items: [
      { title: "Launch week playbook", excerpt: "Checklist for shipping a launch.", date: "2026-01-04", url: "https://kit.com" },
      { title: "Five growth systems", excerpt: "Systems for predictable growth.", date: "2026-01-01", url: "https://kit.com" }
    ]
  },
  instagram: {
    heading: "From the studio",
    images: [
      { url: ENV["LP_IMAGE_2"], alt: "Studio grid 1", href: "https://kit.com" },
      { url: ENV["LP_IMAGE_3"], alt: "Studio grid 2", href: "https://kit.com" },
      { url: ENV["LP_IMAGE_4"], alt: "Studio grid 3", href: "https://kit.com" }
    ]
  }
}
doc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: content[:hero][:headline] }] },
    { type: "paragraph", content: [{ type: "text", text: content[:hero][:subhead] }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Features" }] },
    { type: "bulletList", content: content[:features][:items].map { |item|
      { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: item[:title] }] }] }
    } },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Gallery" }] },
    { type: "image", attrs: { src: content[:image][:url], alt: content[:image][:alt] } },
    { type: "image", attrs: { src: content[:gallery][:images][0][:url], alt: content[:gallery][:images][0][:alt] } },
    { type: "image", attrs: { src: content[:gallery][:images][1][:url], alt: content[:gallery][:images][1][:alt] } },
    { type: "image", attrs: { src: content[:gallery][:images][2][:url], alt: content[:gallery][:images][2][:alt] } },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Testimonials" }] },
    { type: "paragraph", content: [{ type: "text", text: "\"#{content[:testimonials][:items][0][:quote]}\" - #{content[:testimonials][:items][0][:name]}" }] },
    { type: "paragraph", content: [{ type: "text", text: "\"#{content[:testimonials][:items][1][:quote]}\" - #{content[:testimonials][:items][1][:name]}" }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Social icons" }] },
    { type: "paragraph", content: [{ type: "text", text: "YouTube, Instagram, X" }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Link list" }] },
    { type: "paragraph", content: [{ type: "text", text: "Start here and creator resources." }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Newsletter feed" }] },
    { type: "paragraph", content: [{ type: "text", text: "Recent issues and highlights." }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Instagram grid" }] },
    { type: "image", attrs: { src: content[:instagram][:images][0][:url], alt: content[:instagram][:images][0][:alt] } }
  ]
}
puts({
  name: "Launch waitlist",
  status: "draft",
  document: doc,
  thank_you_document: { type: "doc", content: [] },
  settings: {
    editor: {
      blocks: ["hero", "text", "features", "image", "gallery", "testimonials", "social", "links", "newsletter", "instagram", "form"],
      content: content
    }
  }
}.to_json)')
landing_response=$(api_json POST "$API_BASE_URL/landing_pages" "$landing_payload" "${workspace_header[@]}")
landing_id=$(printf "%s" "$landing_response" | json_value data id)
landing_publish_response=$(api_json POST "$API_BASE_URL/landing_pages/${landing_id}/publish" "" "${workspace_header[@]}")
landing_slug=$(printf "%s" "$landing_publish_response" | json_value data slug)
info "Landing page id: ${landing_id}"
info "Landing page slug: ${landing_slug}"

log "Recording landing page visit"
if [[ -n "${landing_slug}" ]]; then
  api_json GET "$API_BASE_URL/public/landing_pages/${landing_slug}" >/dev/null
fi

log "Submitting landing page signup"
landing_submit_payload=$(TAG_ID_ONE="$tag_id" ruby -rjson -e 'puts({
  email: "landing+demo@kit.local",
  first_name: "Landing",
  last_name: "Subscriber",
  custom_fields: { company: "Studio Landing" },
  tag_ids: [ENV["TAG_ID_ONE"]],
  referrer: "https://example.com/launch",
  utm: { source: "kit", medium: "email", campaign: "landing-demo" }
}.to_json)')
landing_submit_response=$(api_json POST "$API_BASE_URL/landing_pages/${landing_id}/submissions" "$landing_submit_payload")
landing_submission_id=$(printf "%s" "$landing_submit_response" | json_value data id)
if [[ -z "$landing_submission_id" ]]; then
  die "Landing page submission failed"
fi
info "Landing page submission id: ${landing_submission_id}"

log "Validating landing page content"
landing_check=$(api_json GET "$API_BASE_URL/landing_pages/${landing_id}" "" "${workspace_header[@]}")
landing_headline=$(printf "%s" "$landing_check" | json_value data settings editor content hero headline)
landing_image_url=$(printf "%s" "$landing_check" | json_value data settings editor content image url)
if [[ -z "$landing_headline" || -z "$landing_image_url" ]]; then
  die "Landing page content missing from API response"
fi

log "Creating form"
form_payload=$(TAG_ID_ONE="$tag_id" TAG_ID_TWO="$tag_id_two" ruby -rjson -e 'content = {
  hero: {
    headline: "Join the newsletter",
    subhead: "Weekly insights and playbooks for creators."
  },
  text: {
    body: "Get the next update in your inbox. Unsubscribe any time."
  },
  form: {
    ctaLabel: "Sign me up",
    fields: [
      { id: "first_name", label: "First name", type: "first_name", required: false, placeholder: "Jordan" },
      { id: "email", label: "Email address", type: "email", required: true, placeholder: "jordan@example.com" },
      { id: "company", label: "Company", type: "custom", key: "company", placeholder: "Creator studio" },
      {
        id: "topics",
        label: "Topics",
        type: "tags",
        selection: "multi",
        tagIds: [ENV["TAG_ID_ONE"], ENV["TAG_ID_TWO"]],
        tagOptions: [
          { id: ENV["TAG_ID_ONE"], name: "Newsletter" },
          { id: ENV["TAG_ID_TWO"], name: "Launches" }
        ]
      }
    ]
  }
}
doc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: content[:hero][:headline] }] },
    { type: "paragraph", content: [{ type: "text", text: content[:hero][:subhead] }] }
  ]
}
puts({
  name: "Newsletter form",
  display_mode: "inline",
  status: "draft",
  document: doc,
  settings: {
    editor: {
      blocks: ["hero", "text", "form"],
      content: content
    }
  }
}.to_json)')
form_response=$(api_json POST "$API_BASE_URL/forms" "$form_payload" "${workspace_header[@]}")
form_id=$(printf "%s" "$form_response" | json_value data id)
api_json POST "$API_BASE_URL/forms/${form_id}/publish" "" "${workspace_header[@]}" >/dev/null
info "Form id: ${form_id}"

log "Recording form visit"
api_json GET "$API_BASE_URL/public/forms/${form_id}" >/dev/null

log "Submitting form signup"
form_submit_payload=$(TAG_ID_TWO="$tag_id_two" ruby -rjson -e 'puts({
  email: "form+demo@kit.local",
  first_name: "Form",
  last_name: "Subscriber",
  custom_fields: { company: "Form Studio" },
  tag_ids: [ENV["TAG_ID_TWO"]],
  referrer: "https://example.com/forms",
  utm: { source: "kit", medium: "email", campaign: "form-demo" }
}.to_json)')
form_submit_response=$(api_json POST "$API_BASE_URL/forms/${form_id}/submissions" "$form_submit_payload")
form_submission_id=$(printf "%s" "$form_submit_response" | json_value data id)
if [[ -z "$form_submission_id" ]]; then
  die "Form submission failed"
fi
info "Form submission id: ${form_submission_id}"

log "Validating form content"
form_check=$(api_json GET "$API_BASE_URL/forms/${form_id}" "" "${workspace_header[@]}")
form_headline=$(printf "%s" "$form_check" | json_value data settings editor content hero headline)
form_cta=$(printf "%s" "$form_check" | json_value data settings editor content form ctaLabel)
if [[ -z "$form_headline" || -z "$form_cta" ]]; then
  die "Form content missing from API response"
fi

log "Validating subscriber tags and custom fields"
landing_subscribers=$(api_json GET "$API_BASE_URL/subscribers?q=landing" "" "${workspace_header[@]}")
landing_subscriber_id=$(printf "%s" "$landing_subscribers" | json_value data 0 id)
landing_company=$(printf "%s" "$landing_subscribers" | json_value data 0 custom_fields company)
if [[ -z "$landing_subscriber_id" || "$landing_company" != "Studio Landing" ]]; then
  die "Landing page subscriber custom fields missing"
fi
landing_tags=$(api_json GET "$API_BASE_URL/subscribers/${landing_subscriber_id}/tags" "" "${workspace_header[@]}")
landing_tag_name=$(printf "%s" "$landing_tags" | json_value data 0 name)
if [[ -z "$landing_tag_name" ]]; then
  die "Landing page subscriber tags missing"
fi

form_subscribers=$(api_json GET "$API_BASE_URL/subscribers?q=form" "" "${workspace_header[@]}")
form_subscriber_id=$(printf "%s" "$form_subscribers" | json_value data 0 id)
form_company=$(printf "%s" "$form_subscribers" | json_value data 0 custom_fields company)
if [[ -z "$form_subscriber_id" || "$form_company" != "Form Studio" ]]; then
  die "Form subscriber custom fields missing"
fi
form_tags=$(api_json GET "$API_BASE_URL/subscribers/${form_subscriber_id}/tags" "" "${workspace_header[@]}")
form_tag_name=$(printf "%s" "$form_tags" | json_value data 0 name)
if [[ -z "$form_tag_name" ]]; then
  die "Form subscriber tags missing"
fi
info "Subscriber tags and custom fields validated"

log "Creating subscribers"
subscriber_ids=()
subscriber_emails=()
for name in "Nathan Barry" "Alex Rivera" "Sam Lee"; do
  first_name=$(printf "%s" "$name" | awk '{print $1}')
  last_name=$(printf "%s" "$name" | awk '{print $2}')
  email="$(printf "%s" "$first_name" | tr '[:upper:]' '[:lower:]')+${timestamp}@kit.local"
  subscriber_payload=$(SUB_EMAIL="$email" SUB_FIRST="$first_name" SUB_LAST="$last_name" ruby -rjson -e 'puts({
    email: ENV["SUB_EMAIL"],
    first_name: ENV["SUB_FIRST"],
    last_name: ENV["SUB_LAST"],
    status: "active",
    signup_source: "import"
  }.to_json)')
  subscriber_response=$(api_json POST "$API_BASE_URL/subscribers" "$subscriber_payload" "${workspace_header[@]}")
  subscriber_id=$(printf "%s" "$subscriber_response" | json_value data id)
  subscriber_ids+=("$subscriber_id")
  subscriber_emails+=("$email")
done
info "Subscribers created: ${#subscriber_ids[@]}"

log "Tagging first subscriber"
tag_assign_payload=$(TAG_ID="$tag_id" ruby -rjson -e 'puts({ tag_id: ENV["TAG_ID"] }.to_json)')
api_json POST "$API_BASE_URL/subscribers/${subscriber_ids[0]}/tags" "$tag_assign_payload" "${workspace_header[@]}" >/dev/null

log "Creating segment"
segment_payload=$(TAG_ID="$tag_id" ruby -rjson -e 'puts({
  name: "Newsletter subscribers",
  rules: {
    op: "and",
    children: [
      { field: "tag", op: "in", value: [ENV["TAG_ID"]] }
    ]
  }
}.to_json)')
segment_response=$(api_json POST "$API_BASE_URL/segments" "$segment_payload" "${workspace_header[@]}")
segment_id=$(printf "%s" "$segment_response" | json_value data id)
info "Segment id: ${segment_id}"

log "Previewing segment"
api_json POST "$API_BASE_URL/segments/preview" "$segment_payload" "${workspace_header[@]}" >/dev/null

log "Creating sequence"
sequence_payload=$(ruby -rjson -e 'steps = [
  {
    position: 1,
    delay_days: 0,
    subject: "Welcome to Kit",
    document: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Thanks for joining!" }] }] }
  },
  {
    position: 2,
    delay_days: 2,
    subject: "Your next steps",
    document: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Here is how to get started." }] }] }
  }
]
puts({
  name: "Welcome series",
  status: "draft",
  steps: steps
}.to_json)')
sequence_response=$(api_json POST "$API_BASE_URL/sequences" "$sequence_payload" "${workspace_header[@]}")
sequence_id=$(printf "%s" "$sequence_response" | json_value data id)
info "Sequence id: ${sequence_id}"

log "Creating template"
template_payload=$(ruby -rjson -e 'doc = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Template content goes here." }] }]
}
puts({
  type: "email",
  name: "Starter template",
  category: "Welcome",
  document: doc
}.to_json)')
template_response=$(api_json POST "$API_BASE_URL/templates" "$template_payload" "${workspace_header[@]}")
template_id=$(printf "%s" "$template_response" | json_value data id)
info "Template id: ${template_id}"

log "Validating email templates list"
templates_list=$(api_json GET "$API_BASE_URL/templates?type=email" "" "${workspace_header[@]}")
template_first=$(printf "%s" "$templates_list" | json_value data 0 id)
if [[ -z "$template_first" ]]; then
  die "Email templates list returned empty data"
fi

log "Creating recommendation"
recommendation_payload=$(ruby -rjson -e 'puts({
  recommended_creator_name: "Design Snacks",
  recommended_creator_url: "https://kit.com/design-snacks",
  status: "active"
}.to_json)')
recommendation_response=$(api_json POST "$API_BASE_URL/recommendations" "$recommendation_payload" "${workspace_header[@]}")
recommendation_id=$(printf "%s" "$recommendation_response" | json_value data id)
info "Recommendation id: ${recommendation_id}"

log "Creating media asset"
media_payload=$(LP_IMAGE_5="$lp_image_5" ruby -rjson -e 'puts({
  url: ENV["LP_IMAGE_5"],
  kind: "image"
}.to_json)')
media_response=$(api_json POST "$API_BASE_URL/media_assets" "$media_payload" "${workspace_header[@]}")
media_id=$(printf "%s" "$media_response" | json_value data id)
info "Media asset id: ${media_id}"

log "Creating broadcast"
broadcast_payload=$(ruby -rjson -e 'doc = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Hello from Kit demo." }] }]
}
puts({
  name: "Weekly update",
  subject: "Hello from Kit",
  status: "draft",
  document: doc
}.to_json)')
broadcast_response=$(api_json POST "$API_BASE_URL/broadcasts" "$broadcast_payload" "${workspace_header[@]}")
broadcast_id=$(printf "%s" "$broadcast_response" | json_value id)
info "Broadcast id: ${broadcast_id}"

log "Sending broadcast"
send_payload=$(ruby -rjson -e 'puts({
  audience: { type: "segment", id: ENV["SEGMENT_ID"] }
}.to_json)' SEGMENT_ID="$segment_id")
api_json POST "$API_BASE_URL/broadcasts/${broadcast_id}/send" "$send_payload" "${workspace_header[@]}" >/dev/null

log "Triggering Mailpit webhook (open + click)"
webhook_timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
mailpit_open=$(ruby -rjson -e 'puts({
  event: "open",
  workspace_id: ENV["WORKSPACE_ID"],
  broadcast_id: ENV["BROADCAST_ID"],
  subscriber_id: ENV["SUBSCRIBER_ID"],
  email: ENV["SUBSCRIBER_EMAIL"],
  timestamp: ENV["OCCURRED_AT"]
}.to_json)' WORKSPACE_ID="$workspace_id" BROADCAST_ID="$broadcast_id" SUBSCRIBER_ID="${subscriber_ids[0]}" SUBSCRIBER_EMAIL="${subscriber_emails[0]}" OCCURRED_AT="$webhook_timestamp")
mailpit_click=$(ruby -rjson -e 'puts({
  event: "click",
  workspace_id: ENV["WORKSPACE_ID"],
  broadcast_id: ENV["BROADCAST_ID"],
  subscriber_id: ENV["SUBSCRIBER_ID"],
  email: ENV["SUBSCRIBER_EMAIL"],
  timestamp: ENV["OCCURRED_AT"]
}.to_json)' WORKSPACE_ID="$workspace_id" BROADCAST_ID="$broadcast_id" SUBSCRIBER_ID="${subscriber_ids[0]}" SUBSCRIBER_EMAIL="${subscriber_emails[0]}" OCCURRED_AT="$webhook_timestamp")
api_json POST "$API_BASE_URL/webhooks/mailpit" "$mailpit_open" >/dev/null
api_json POST "$API_BASE_URL/webhooks/mailpit" "$mailpit_click" >/dev/null
info "Webhook events sent"

log "Ingesting event"
event_payload=$(ruby -rjson -e 'puts({
  event_type: "page_view",
  payload: { path: "/grow/landing-pages" }
}.to_json)')
api_json POST "$API_BASE_URL/events" "$event_payload" "${workspace_header[@]}" >/dev/null

log "Recording creator profile activity"
profile_view_payload=$(WORKSPACE_ID="$workspace_id" ruby -rjson -e 'puts({
  event_type: "profile_view",
  content_type: "creator_profile",
  content_id: ENV["WORKSPACE_ID"]
}.to_json)')
api_json POST "$API_BASE_URL/events" "$profile_view_payload" "${workspace_header[@]}" >/dev/null
profile_subscribe_payload=$(WORKSPACE_ID="$workspace_id" ruby -rjson -e 'puts({
  event_type: "profile_subscribe",
  content_type: "creator_profile",
  content_id: ENV["WORKSPACE_ID"]
}.to_json)')
api_json POST "$API_BASE_URL/events" "$profile_subscribe_payload" "${workspace_header[@]}" >/dev/null

log "Fetching analytics"
start_date=$(ruby -e 'require "date"; puts (Date.today - 29).iso8601')
end_date=$(ruby -e 'require "date"; puts Date.today.iso8601')
api_json GET "$API_BASE_URL/subscribers/analytics?start=${start_date}&end=${end_date}" "" "${workspace_header[@]}" >/dev/null
api_json GET "$API_BASE_URL/grow/content?start=${start_date}&end=${end_date}" "" "${workspace_header[@]}" >/dev/null
landing_reports=$(api_json GET "$API_BASE_URL/landing_pages/${landing_id}/reports?start=${start_date}&end=${end_date}" "" "${workspace_header[@]}")
landing_total=$(printf "%s" "$landing_reports" | json_value data totals subscribers)
[[ -z "$landing_total" ]] && die "Landing page reports missing totals.subscribers"
landing_referrer=$(printf "%s" "$landing_reports" | json_value data referrers 0 label)
landing_utm=$(printf "%s" "$landing_reports" | json_value data utm source 0 label)
[[ -z "$landing_referrer" ]] && die "Landing page reports missing referrer data"
[[ -z "$landing_utm" ]] && die "Landing page reports missing UTM source data"
form_reports=$(api_json GET "$API_BASE_URL/forms/${form_id}/reports?start=${start_date}&end=${end_date}" "" "${workspace_header[@]}")
form_total=$(printf "%s" "$form_reports" | json_value data totals subscribers)
[[ -z "$form_total" ]] && die "Form reports missing totals.subscribers"
form_referrer=$(printf "%s" "$form_reports" | json_value data referrers 0 label)
form_utm=$(printf "%s" "$form_reports" | json_value data utm source 0 label)
[[ -z "$form_referrer" ]] && die "Form reports missing referrer data"
[[ -z "$form_utm" ]] && die "Form reports missing UTM source data"
api_json GET "$API_BASE_URL/dashboard" "" "${workspace_header[@]}" >/dev/null
broadcast_summary=$(api_json GET "$API_BASE_URL/analytics/broadcasts?start=${start_date}&end=${end_date}" "" "${workspace_header[@]}")
broadcast_sent=$(printf "%s" "$broadcast_summary" | json_value data current sent)
[[ -z "$broadcast_sent" ]] && die "Broadcast analytics missing current.sent"
latest_broadcast=$(api_json GET "$API_BASE_URL/analytics/broadcasts/latest" "" "${workspace_header[@]}")
latest_id=$(printf "%s" "$latest_broadcast" | json_value data id)
[[ -z "$latest_id" ]] && warn "Latest broadcast performance not available yet"
broadcasts_list=$(api_json GET "$API_BASE_URL/broadcasts" "" "${workspace_header[@]}")
broadcast_open_rate=$(printf "%s" "$broadcasts_list" | json_value 0 metrics open_rate)
if [[ -z "$broadcast_open_rate" ]]; then
  warn "Broadcast list metrics missing (open_rate)"
fi
recommendation_summary=$(api_json GET "$API_BASE_URL/analytics/recommendations?start=${start_date}&end=${end_date}" "" "${workspace_header[@]}")
reco_views=$(printf "%s" "$recommendation_summary" | json_value data totals views)
[[ -z "$reco_views" ]] && die "Recommendation analytics missing totals.views"
profile_reports=$(api_json GET "$API_BASE_URL/creator_profile/reports?start=${start_date}&end=${end_date}" "" "${workspace_header[@]}")
profile_views=$(printf "%s" "$profile_reports" | json_value data totals views)
[[ -z "$profile_views" ]] && die "Creator profile reports missing totals.views"

log "Fetching public routes"
if [[ -n "${landing_slug}" ]]; then
  api_json GET "$API_BASE_URL/public/landing_pages/${landing_slug}" >/dev/null
fi
api_json GET "$API_BASE_URL/public/forms/${form_id}" >/dev/null
api_json GET "$API_BASE_URL/public/creator_profiles/${workspace_handle}" >/dev/null

log "Logging out"
api_json POST "$API_BASE_URL/auth/logout" "" -H "X-User-ID: $user_id" >/dev/null
logout_status=$(curl -sS -o /dev/null -w "%{http_code}" "$API_BASE_URL/auth/current")
if [[ "$logout_status" -ne 401 ]]; then
  warn "Expected 401 after logout without a session, got ${logout_status}"
fi

log "Done"
info "User:        ${USER_EMAIL} (${user_id})"
info "Password:    ${USER_PASSWORD}"
info "Workspace:   ${workspace_id}"
info "Workspace handle: ${workspace_handle}"
info "Landing:     ${landing_id}"
info "Landing slug:${landing_slug}"
info "Form:        ${form_id}"
info "Subscribers: ${#subscriber_ids[@]}"
info "Tag:         ${tag_id}"
info "Segment:     ${segment_id}"
info "Sequence:    ${sequence_id}"
info "Template:    ${template_id}"
info "Recommend:   ${recommendation_id}"
info "Media asset: ${media_id}"
info "Broadcast:   ${broadcast_id}"
info "Webhook:     ${webhook_id}"
info "Mailpit:     http://localhost:8025"
