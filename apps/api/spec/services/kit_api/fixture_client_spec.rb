# frozen_string_literal: true

require "rails_helper"
require "net/http"

RSpec.describe KitApi::FixtureClient do
  it "matches the committed web fixture and contains only redacted identities" do
    api_fixture = JSON.parse(Rails.root.join("config/kit_api/fixtures.json").read)
    web_root = Pathname(ENV.fetch("WEB_APP_ROOT", Rails.root.join("../web").to_s))
    web_fixture = JSON.parse(web_root.join("lib/demo/kitFixtures.json").read)
    serialized = JSON.generate(api_fixture)

    expect(api_fixture).to eq(web_fixture)
    expect(serialized.scan(/[A-Z0-9._%+-]+@([A-Z0-9.-]+)/i).flatten.uniq).to eq(["example.test"])
    expect(serialized).not_to match(/(?:sk_|pk_|kit_api_key|bearer\s)[a-z0-9_-]+/i)
  end

  it "serves V4-shaped account and collection contracts without network egress" do
    expect(Net::HTTP).not_to receive(:start)
    client = described_class.new

    expect(client.account).to include("user", "account")
    expect(client.list_forms.fetch("forms").length).to eq(2)
    expect(client.list_subscribers.fetch("subscribers").length).to eq(2)
    expect(client.list_broadcasts.fetch("broadcasts").length).to eq(2)
  end

  it "retries a rate limit once and honors bounded server retries" do
    rate_limited = described_class.new(simulate: "429_once")
    server_error = described_class.new(simulate: "500_twice")

    expect(rate_limited.list_forms).to include("forms")
    expect(rate_limited.last_attempt_count).to eq(2)
    expect(server_error.list_forms).to include("forms")
    expect(server_error.last_attempt_count).to eq(3)
  end

  it "does not retry authorization, not-found, or malformed-contract errors" do
    unauthorized = described_class.new(simulate: "401")
    not_found = described_class.new(simulate: "404")
    malformed = described_class.new(simulate: "malformed")

    expect { unauthorized.account }.to raise_error(KitApi::Unauthorized)
    expect(unauthorized.last_attempt_count).to eq(1)
    expect { not_found.list_subscribers }.to raise_error(KitApi::NotFound)
    expect(not_found.last_attempt_count).to eq(1)
    expect { malformed.list_forms }.to raise_error(KitApi::SchemaError)
    expect(malformed.last_attempt_count).to eq(1)
  end

  it "stops persistent rate limits and timeouts at the retry budget" do
    rate_limited = described_class.new(simulate: "429")
    timeout = described_class.new(simulate: "timeout")

    expect { rate_limited.list_broadcasts }.to raise_error(KitApi::RateLimited)
    expect(rate_limited.last_attempt_count).to eq(3)
    expect { timeout.list_broadcasts }.to raise_error(KitApi::TimeoutError)
    expect(timeout.last_attempt_count).to eq(3)
  end
end
