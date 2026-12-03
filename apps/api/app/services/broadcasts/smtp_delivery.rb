# frozen_string_literal: true

require "net/smtp"

module Broadcasts
  # Keeps the SMTP command that produced a rejection. A failed QUIT can never
  # undo an acknowledged DATA command.
  class SmtpDelivery < Mail::SMTP
    TRANSPORT_ERRORS = [IOError, SystemCallError, SocketError, Timeout::Error, OpenSSL::SSL::SSLError].freeze
    PERMANENT_ADDRESS_REPLY = /\A5\d\d[ -]5\.1\.[1236](?:\s|\z)/

    class Failure < StandardError
      attr_reader :disposition, :stage, :reply_code

      def initialize(disposition:, stage:, reply_code: nil)
        @disposition = disposition
        @stage = stage
        @reply_code = reply_code
        super("Broadcast SMTP #{stage} #{disposition}")
      end
    end

    def deliver!(message)
      envelope = Mail::SmtpEnvelope.new(message)
      recipient = envelope.to.sole
      stage = :connection
      accepted = nil
      failure = nil

      begin
        start_smtp_session do |smtp|
          stage = :sender
          sender = if !recipient.ascii_only? && smtp.capable?("SMTPUTF8")
            Net::SMTP::Address.new(envelope.from, "SMTPUTF8")
          else
            envelope.from
          end
          smtp.mailfrom(sender)
          stage = :recipient
          smtp.rcptto(recipient)
          stage = :data
          accepted = smtp.data(envelope.message)
        rescue Net::SMTPError, *TRANSPORT_ERRORS => error
          failure = classify_failure(stage, error)
        end
      rescue Net::SMTPError, *TRANSPORT_ERRORS => error
        failure ||= classify_failure(stage, error) unless accepted
      end

      raise failure if failure

      settings[:return_response] ? accepted : self
    end

    private

    def classify_failure(stage, error)
      response = error.response if error.is_a?(Net::SMTPError)
      code = response&.status
      disposition =
        if code&.match?(/\A4\d\d\z/)
          :retry
        elsif stage == :recipient && response&.message.to_s.match?(PERMANENT_ADDRESS_REPLY)
          :bounce
        elsif code&.match?(/\A5\d\d\z/)
          :fail
        elsif stage == :data
          :uncertain
        elsif error.is_a?(Net::SMTPError) || error.is_a?(OpenSSL::SSL::SSLError)
          :fail
        else
          :retry
        end
      Failure.new(disposition: disposition, stage: stage, reply_code: code)
    end
  end
end
