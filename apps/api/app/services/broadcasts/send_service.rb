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

    def self.call(workspace:, broadcast:, idempotency_key:, audience:, review_revision: nil, scheduled_for: nil)
      new(
        workspace: workspace,
        broadcast: broadcast,
        idempotency_key: idempotency_key,
        audience: audience,
        review_revision: review_revision,
        scheduled_for: scheduled_for
      ).call
    end

    def initialize(workspace:, broadcast:, idempotency_key:, audience:, review_revision: nil, scheduled_for: nil)
      @workspace = workspace
      @broadcast = broadcast
      @idempotency_key = idempotency_key
      @audience = audience
      @review_revision = review_revision if review_revision.is_a?(String)
      @scheduled_for = parse_schedule(scheduled_for)
    end

    def call
      result = nil

      ActiveRecord::Base.transaction do
        reservation = reserve_idempotency_key
        result = resolve_existing_reservation(reservation)
        next if result

        @broadcast.lock!
        if @scheduled_for && @scheduled_for <= Time.current
          raise_error("invalid_schedule", "Choose a future send time", :unprocessable_content)
        end
        review = Review.call(workspace: @workspace, broadcast: @broadcast, audience: @audience)
        if @review_revision.blank?
          raise_error("review_required", "Review the broadcast and audience before sending", :unprocessable_content)
        end
        unless ActiveSupport::SecurityUtils.secure_compare(@review_revision, review.revision)
          raise_error("stale_review", "The broadcast or audience changed. Review again before sending.", :conflict)
        end
        raise_error("no_recipients", "No active subscribers to send to", :unprocessable_content) if review.recipients.empty?

        send_batch = create_send_batch(review)
        response = response_for(send_batch)
        Idempotency::Coordinator.complete!(reservation, response: response)
        result = Result.new(response: response, send_batch_id: send_batch.id, replayed: false)
      end

      result
    end

    private

    def reserve_idempotency_key
      payload = { broadcast_id: @broadcast.id, audience: @audience, review_revision: @review_revision }
      payload[:scheduled_for] = @scheduled_for.utc.iso8601(6) if @scheduled_for
      fingerprint = Idempotency::Fingerprint.call(
        operation: "broadcast.send",
        payload: payload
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

    def create_send_batch(review)
      @broadcast.update!(status: @scheduled_for ? "scheduled" : "sending", scheduled_for: @scheduled_for)
      send_batch = BroadcastSendBatch.create!(
        workspace: @workspace,
        broadcast: @broadcast,
        audience: review.audience,
        approved_content: review.content,
        run_at: @scheduled_for || Time.current,
        status: "queued",
        total_recipients: review.recipients.length,
        sent_count: 0,
        failed_count: 0,
        created_at: Time.current
      )

      BroadcastRecipient.insert_all!(review.recipients.map do |id, email|
        {
          send_batch_id: send_batch.id,
          subscriber_id: id,
          email: email,
          status: "queued",
          created_at: Time.current
        }
      end)
      send_batch
    end

    def response_for(send_batch)
      data = {
        "broadcast_id" => @broadcast.id,
        "send_batch_id" => send_batch.id,
        "total_recipients" => send_batch.total_recipients
      }
      data["scheduled_for"] = @scheduled_for.utc.iso8601(6) if @scheduled_for
      { "data" => data }
    end

    def parse_schedule(value)
      return if value.nil?

      if value.is_a?(String) && value.match?(/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})\z/)
        return DateTime.iso8601(value).to_time
      end

      raise ArgumentError
    rescue ArgumentError
      raise_error("invalid_schedule", "Choose a valid send time with a time zone", :unprocessable_content)
    end

    def raise_error(code, message, status)
      raise Error.new(code: code, message: message, status: status)
    end
  end
end
