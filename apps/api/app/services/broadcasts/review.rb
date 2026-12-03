# frozen_string_literal: true

module Broadcasts
  class Review
    Snapshot = Struct.new(:content, :audience, :recipients, :revision, keyword_init: true) do
      def as_json
        {
          revision: revision,
          html: content.fetch("rendered_html"),
          subject: content.fetch("subject"),
          preview_text: content["preview_text"],
          from_name: content["from_name"],
          from_email: content["sender_email"],
          recipient_count: recipients.length,
          audience_label: audience.fetch("label")
        }
      end
    end

    def self.call(workspace:, broadcast:, audience:)
      new(workspace, broadcast, audience).call
    end

    def initialize(workspace, broadcast, audience)
      @workspace = workspace
      @broadcast = broadcast
      @audience = audience
    end

    def call
      validate_broadcast!
      audience, scope = resolve_audience
      recipients = scope.distinct.order(:id).pluck(:id, :email, :updated_at)
      snapshot = BroadcastSendBatch.approval_content_for(@broadcast)
      fingerprint = Idempotency::Fingerprint.call(
        operation: "broadcast.review",
        payload: {
          workspace_id: @workspace.id,
          broadcast_id: @broadcast.id,
          last_cancelled_batch_id: @broadcast.broadcast_send_batches.where(status: "cancelled")
            .order(created_at: :desc, id: :desc).pick(:id),
          content: snapshot,
          audience: audience,
          recipients: recipients.map { |id, email, updated_at| [id, email, updated_at.utc.iso8601(6)] }
        }
      )

      signing_key = Rails.application.key_generator.generate_key("broadcast-review", 32)
      revision = OpenSSL::HMAC.hexdigest("SHA256", signing_key, fingerprint)
      Snapshot.new(content: snapshot, audience: audience, recipients: recipients, revision: revision)
    end

    private

    def validate_broadcast!
      legacy_schedule = @broadcast.scheduled? && !@broadcast.broadcast_send_batches.where(status: %w[queued sending]).exists?
      unless @broadcast.draft? || legacy_schedule
        raise SendService::Error.new(
          code: "broadcast_not_sendable", message: "Broadcast is already sending or has finished", status: :conflict
        )
      end

      if @broadcast.subject.blank? || @broadcast.document.blank?
        attribute = @broadcast.subject.blank? ? "subject" : "content"
        raise SendService::Error.new(
          code: "#{attribute}_required",
          message: "Broadcast #{attribute} is required to send",
          status: :unprocessable_content
        )
      end
    end

    def resolve_audience
      identifier = @audience["id"]
      base_scope = @workspace.subscribers.where(status: "active")

      case @audience["type"]
      when "all_active"
        invalid_audience! if @audience.key?("id")
        [@audience.merge("label" => "All active subscribers"), base_scope]
      when "segment"
        invalid_audience! unless identifier.is_a?(String) && identifier.present?
        segment = @workspace.segments.find_by(id: identifier)
        invalid_audience! unless segment

        [
          @audience.merge("label" => "Segment: #{segment.name}"),
          Segments::SegmentQueryBuilder.call(scope: base_scope, workspace: @workspace, rules: segment.rules, strict: true)
        ]
      when "tag"
        invalid_audience! unless identifier.is_a?(String) && identifier.present?
        tag = @workspace.tags.active.find_by(id: identifier) || @workspace.tags.active.find_by(name: identifier)
        invalid_audience! unless tag

        [
          @audience.merge("id" => tag.id, "label" => "Tag: #{tag.name}"),
          base_scope.joins(:subscriber_tags).where(subscriber_tags: { tag_id: tag.id })
        ]
      else
        invalid_audience!
      end
    end

    def invalid_audience!
      raise SendService::Error.new(
        code: "invalid_audience",
        message: "Choose all active subscribers, an available tag, or an available segment",
        status: :unprocessable_content
      )
    end
  end
end
