# frozen_string_literal: true

require "rails_helper"

RSpec.describe ApiAccessToken do
  let(:user) { create_user }

  it "stores only a digest and authenticates the opaque token" do
    record, raw_token = described_class.issue_for(user)

    expect(record.token_digest).to eq(described_class.digest(raw_token))
    expect(record.token_digest).not_to include(raw_token)
    expect(described_class.authenticate(raw_token)).to eq(record)
  end

  it "rejects revoked and expired tokens" do
    revoked, revoked_token = described_class.issue_for(user)
    revoked.revoke!
    expired, expired_token = described_class.issue_for(user, ttl: -1.minute)

    expect(described_class.authenticate(revoked_token)).to be_nil
    expect(described_class.authenticate(expired_token)).to be_nil
    expect(expired).not_to be_active
  end
end
