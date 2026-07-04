# frozen_string_literal: true

module Broadcasts
  class SendService
    Result = Struct.new(:response, :send_batch_id, :replayed, keyword_init: true)

    class Error < StandardError
      attr_reader :code, :status

      def initialize(code:, message:, status:)
        @code = code
        @status = status
        super(message)
      end
    end

    def self.call(workspace:, broadcast:, idempotency_key:, audience:)
      new(
        workspace: workspace,
        broadcast: broadcast,
        idempotency_key: idempotency_key,
        audience: audience
      ).call
    end

    def initialize(workspace:, broadcast:, idempotency_key:, audience:)
      @workspace = workspace
      @broadcast = broadcast
      @idempotency_key = idempotency_key
      @audience = audience
    end

    def call
      result = nil

      ActiveRecord::Base.transaction do
        reservation = reserve_idempotency_key
        result = resolve_existing_reservation(reservation)
        next if result

        @broadcast.lock!
        validate_broadcast!
        recipients = resolve_recipients.to_a
        raise_error("no_recipients", "No active subscribers to send to", :unprocessable_content) if recipients.empty?

        send_batch = create_send_batch(recipients)
        response = response_for(send_batch)
        Idempotency::Coordinator.complete!(reservation, response: response)
        result = Result.new(response: response, send_batch_id: send_batch.id, replayed: false)
      end

      result
    end

    private

    def reserve_idempotency_key
      fingerprint = Idempotency::Fingerprint.call(
        operation: "broadcast.send",
        payload: { broadcast_id: @broadcast.id, audience: @audience }
      )
      Idempotency::Coordinator.reserve!(
        workspace: @workspace,
        key: @idempotency_key,
        fingerprint: fingerprint
      )
    end

    def resolve_existing_reservation(reservation)
      case reservation.status
      when :acquired
        nil
      when :replay
        Result.new(
          response: reservation.record.response,
          send_batch_id: reservation.record.response.dig("data", "send_batch_id"),
          replayed: true
        )
      when :conflict
        raise_error("idempotency_conflict", "Idempotency key was used for a different request", :conflict)
      when :in_progress
        raise_error("idempotency_in_progress", "A request with this idempotency key is in progress", :conflict)
      when :expired
        raise_error("idempotency_key_expired", "Idempotency key has expired; use a new key", :conflict)
      end
    end

    def validate_broadcast!
      unless @broadcast.draft? || @broadcast.scheduled?
        raise_error("broadcast_not_sendable", "Broadcast is already sending or has finished", :conflict)
      end
      raise_error("subject_required", "Broadcast subject is required to send", :unprocessable_content) if @broadcast.subject.blank?
      raise_error("content_required", "Broadcast content is required to send", :unprocessable_content) if @broadcast.document.blank?
    end

    def create_send_batch(recipients)
      @broadcast.update!(status: "sending")
      send_batch = BroadcastSendBatch.create!(
        workspace: @workspace,
        broadcast: @broadcast,
        audience: @audience,
        status: "queued",
        total_recipients: recipients.length,
        sent_count: 0,
        failed_count: 0,
        created_at: Time.current
      )

      BroadcastRecipient.insert_all!(recipients.map do |subscriber|
        {
          send_batch_id: send_batch.id,
          subscriber_id: subscriber.id,
          email: subscriber.email,
          status: "queued",
          created_at: Time.current
        }
      end)
      send_batch
    end

    def resolve_recipients
      type = @audience.fetch("type").to_s
      identifier = @audience["id"]
      base_scope = @workspace.subscribers.where(status: "active")

      case type
      when "segment"
        segment = @workspace.segments.find_by(id: identifier)
        return base_scope unless segment

        Segments::SegmentQueryBuilder.call(scope: base_scope, workspace: @workspace, rules: segment.rules)
      when "tag"
        tag = @workspace.tags.find_by(id: identifier) || @workspace.tags.find_by(name: identifier.to_s)
        return base_scope unless tag

        base_scope.joins(:subscriber_tags).where(subscriber_tags: { tag_id: tag.id })
      else
        base_scope
      end
    end

    def response_for(send_batch)
      {
        "data" => {
          "broadcast_id" => @broadcast.id,
          "send_batch_id" => send_batch.id,
          "total_recipients" => send_batch.total_recipients
        }
      }
    end

    def raise_error(code, message, status)
      raise Error.new(code: code, message: message, status: status)
    end
  end
end
