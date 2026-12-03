# frozen_string_literal: true

require "ipaddr"

class TrustedProxyHeaders
  def self.parse(value)
    value.to_s.split(",").map(&:strip).reject(&:empty?).map do |cidr|
      range = IPAddr.new(cidr)
      raise ArgumentError, "TRUSTED_PROXY_CIDRS must name specific ingress ranges" if range.prefix.zero?

      range
    end
  rescue IPAddr::Error
    raise ArgumentError, "TRUSTED_PROXY_CIDRS must contain valid IP addresses or CIDRs"
  end

  def initialize(app, trusted_proxies)
    @app = app
    @trusted_proxies = trusted_proxies
  end

  def call(env)
    env.delete("HTTP_CLIENT_IP")
    env.delete("HTTP_FORWARDED")
    env.delete("HTTP_X_FORWARDED_FOR") unless trusted_peer?(env["REMOTE_ADDR"])
    @app.call(env)
  end

  private

  def trusted_peer?(address)
    return false if @trusted_proxies.empty?

    peer = IPAddr.new(address.to_s)
    @trusted_proxies.any? { |proxy| proxy.include?(peer) || proxy.include?(peer.native) }
  rescue IPAddr::Error
    false
  end
end
