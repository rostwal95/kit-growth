# frozen_string_literal: true

require "rails_helper"

RSpec.describe TrustedProxyHeaders do
  let(:trusted) { described_class.parse("198.51.100.0/27, 2001:db8:1::/48") }

  it "uses distinct visitors through a configured public proxy chain" do
    expect(client_ip("198.51.100.15", forwarded_for: "203.0.113.10, 192.0.2.11, 198.51.100.13")).to eq("192.0.2.11")
    expect(client_ip("2001:db8:1::3", forwarded_for: "2001:db8:2::4")).to eq("2001:db8:2::4")
  end

  it "uses the socket address when an untrusted peer supplies forwarding headers" do
    expect(client_ip("192.0.2.11", forwarded_for: "203.0.113.10")).to eq("192.0.2.11")
    expect(client_ip("10.0.0.123", forwarded_for: "203.0.113.10")).to eq("10.0.0.123")
  end

  it "rejects malformed and all-address trust configurations" do
    expect { described_class.parse("not-an-address") }.to raise_error(ArgumentError, /valid IP/)
    expect { described_class.parse("::/0") }.to raise_error(ArgumentError, /specific ingress/)
  end

  def client_ip(peer, forwarded_for:)
    result = nil
    endpoint = lambda do |env|
      result = ActionDispatch::Request.new(env).remote_ip
      [204, {}, []]
    end
    remote_ip = ActionDispatch::RemoteIp.new(endpoint, true, trusted)
    gate = described_class.new(remote_ip, trusted)
    gate.call(Rack::MockRequest.env_for("/",
      "REMOTE_ADDR" => peer,
      "HTTP_FORWARDED" => "for=203.0.113.92",
      "HTTP_CLIENT_IP" => "203.0.113.93",
      "HTTP_X_FORWARDED_FOR" => forwarded_for))
    result
  end
end
