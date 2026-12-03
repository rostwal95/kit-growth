# frozen_string_literal: true

require "rails_helper"
require "socket"

RSpec.describe Broadcasts::SmtpDelivery do
  let(:message) do
    Mail.new do
      from "sender@example.test"
      to "reader@example.test"
      subject "A sample email"
      body "Local SMTP contract test."
    end
  end

  def with_relay(stage:, reply:)
    server = TCPServer.new("127.0.0.1", 0)
    worker = Thread.new do
      socket = server.accept
      socket.write("220 relay.example.test SMTP\r\n")
      while (line = socket.gets)
        case line
        when /\AEHLO / then socket.write("250 relay.example.test\r\n")
        when /\AMAIL FROM:/ then socket.write(stage == :sender ? "#{reply}\r\n" : "250 OK\r\n")
        when /\ARCPT TO:/ then socket.write(stage == :recipient ? "#{reply}\r\n" : "250 OK\r\n")
        when /\ADATA/
          socket.write("354 End with dot\r\n")
          break unless socket.each_line.any? { |body_line| body_line == ".\r\n" }
          break if stage == :unknown_data
          socket.write(stage == :data ? "#{reply}\r\n" : "250 Stored\r\n")
          break if stage == :quit
        when /\AQUIT/
          socket.write("221 Bye\r\n")
          break
        else
          raise "Unexpected SMTP command in local relay"
        end
      end
    ensure
      socket&.close
    end

    yield described_class.new(address: "127.0.0.1", port: server.addr[1], domain: "example.test", read_timeout: 1)
  ensure
    server&.close
    worker&.join(2)
  end

  [
    [:recipient, "450 4.2.0 Mailbox temporarily unavailable", :retry],
    [:data, "451 4.3.0 Try again", :retry],
    [:recipient, "550 5.1.1 No such mailbox", :bounce],
    [:recipient, "550 5.1.2 Destination domain unavailable", :bounce],
    [:recipient, "553 5.1.3 Recipient address is invalid", :bounce],
    [:recipient, "551 5.1.6 Mailbox moved with no forwarding", :bounce],
    [:recipient, "550 Rejected by relay policy", :fail],
    [:recipient, "550 5.7.1 Rejected by relay policy", :fail],
    [:sender, "550 5.1.1 Sender rejected", :fail],
    [:data, "550 5.1.1 Data rejected", :fail],
    [:unknown_data, nil, :uncertain]
  ].each do |stage, reply, disposition|
    it "records #{disposition} for #{stage} #{reply&.split&.first}" do
      with_relay(stage: stage, reply: reply) do |delivery|
        expect { delivery.deliver!(message) }.to raise_error(described_class::Failure) do |error|
          expect(error).to have_attributes(disposition: disposition, stage: stage == :unknown_data ? :data : stage)
        end
      end
    end
  end

  it "keeps the acceptance when the relay disconnects after acknowledging DATA" do
    with_relay(stage: :quit, reply: nil) do |delivery|
      expect(delivery.deliver!(message)).to equal(delivery)
    end
  end
end
