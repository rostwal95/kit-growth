# frozen_string_literal: true

module V1
  class BroadcastsController < BaseController
    before_action :require_workspace_admin!, only: %i[review send_broadcast]
    before_action :set_broadcast, only: %i[show update destroy review send_broadcast]
    rescue_from Broadcasts::DeliverySettings::Unavailable, with: :delivery_unavailable

    def index
      broadcasts = @workspace.broadcasts.order(created_at: :desc)
      broadcast_ids = broadcasts.pluck(:id)

      metrics_by_id = broadcast_metrics(broadcast_ids)
      audiences_by_id = broadcast_audiences(broadcast_ids)

      render json: broadcasts.map { |broadcast|
        metrics = metrics_by_id[broadcast.id] || {}
        audience = audiences_by_id[broadcast.id]
        broadcast.as_json.merge(
          "metrics" => metrics,
          "audience" => audience
        )
      }
    end

    def show
      render json: @broadcast.as_json.merge(
        "audience" => broadcast_audiences([@broadcast.id])[@broadcast.id],
        "can_send" => can_send_broadcast?
      )
    end

    def create
      return render_invalid_lifecycle unless draft_attributes?

      broadcast = @workspace.broadcasts.new(editable_attributes)

      if broadcast.save
        render json: broadcast, status: :created
      else
        render json: { errors: broadcast.errors }, status: :unprocessable_content
      end
    end

    def update
      return render_invalid_lifecycle unless draft_attributes?

      @broadcast.with_lock do
        if @broadcast.scheduled? && broadcast_params[:status] == "draft" && editable_attributes.empty?
          require_workspace_admin!
          return if performed?

          cancel_schedule!
        elsif !@broadcast.draft?
          return render_broadcast_locked
        elsif !@broadcast.update(editable_attributes)
          return render json: { errors: @broadcast.errors }, status: :unprocessable_content
        end
      end
      render json: @broadcast.as_json.merge("can_send" => can_send_broadcast?)
    end

    def destroy
      @broadcast.with_lock do
        return render_broadcast_locked unless @broadcast.draft?

        @broadcast.destroy!
      end
      head :no_content
    end

    def review
      snapshot = Broadcasts::Review.call(workspace: @workspace, broadcast: @broadcast, audience: resolve_audience_payload)
      render json: { data: snapshot.as_json }
    rescue Broadcasts::SendService::Error => e
      render_error(code: e.code, message: e.message, status: e.status)
    end

    def send_broadcast
      idempotency_key = request.headers["Idempotency-Key"].to_s.strip
      if idempotency_key.blank?
        return render_error(
          code: "idempotency_key_required",
          message: "Idempotency-Key header is required",
          status: :bad_request
        )
      end

      result = Broadcasts::SendService.call(
        workspace: @workspace,
        broadcast: @broadcast,
        idempotency_key: idempotency_key,
        audience: resolve_audience_payload,
        review_revision: params[:review_revision],
        scheduled_for: params[:scheduled_for]
      )
      Broadcasts::DispatchDue.call(batch_id: result.send_batch_id)
      response.set_header("X-Idempotent-Replay", result.replayed ? "true" : "false")
      render json: result.response, status: :accepted
    rescue Broadcasts::SendService::Error => e
      render_error(code: e.code, message: e.message, status: e.status)
    rescue ActiveRecord::RecordInvalid => e
      render_error(code: "validation_error", message: e.message, status: :unprocessable_content)
    end

    private

    def can_send_broadcast?
      @workspace_membership.role.in?(%w[owner admin])
    end

    def delivery_unavailable(error)
      render_error(code: "broadcast_delivery_unavailable", message: error.message, status: :service_unavailable)
    end

    def draft_attributes?
      [nil, "draft"].include?(broadcast_params[:status]) &&
        broadcast_params[:scheduled_for].nil? && broadcast_params[:sent_at].nil?
    end

    def editable_attributes
      broadcast_params.except(:status, :scheduled_for, :sent_at)
    end

    def cancel_schedule!
      @broadcast.broadcast_send_batches.where(status: "queued").find_each do |batch|
        batch.broadcast_recipients.where(status: "queued").update_all(status: "cancelled")
        batch.update!(status: "cancelled", completed_at: Time.current)
      end
      @broadcast.update!(status: "draft", scheduled_for: nil)
    end

    def render_invalid_lifecycle
      render_error(
        code: "approval_required",
        message: "Use the broadcast approval action to send or schedule a message",
        status: :unprocessable_content
      )
    end

    def render_broadcast_locked
      render_error(
        code: "broadcast_locked",
        message: "Cancel the schedule before editing a broadcast",
        status: :conflict
      )
    end

    def set_broadcast
      @broadcast = @workspace.broadcasts.find(params[:id])
    rescue ActiveRecord::RecordNotFound
      render json: { error: "Broadcast not found" }, status: :not_found
    end

    def broadcast_params
      params.require(:broadcast).permit(
        :name,
        :subject,
        :preview_text,
        :from_name,
        :from_email,
        :status,
        :scheduled_for,
        :sent_at,
        document: {} # Allow any JSON structure for the document
      )
    end

    def resolve_audience_payload
      audience = params[:audience]
      nested = params[:send]
      audience = nested[:audience] if !params.key?(:audience) && nested.is_a?(ActionController::Parameters)
      return {} unless audience.is_a?(ActionController::Parameters)

      audience.permit(:type, :id).to_h.stringify_keys
    end

    def broadcast_metrics(broadcast_ids)
      return {} if broadcast_ids.empty?

      sent_counts = BroadcastRecipient.joins(:send_batch).where(
        status: "sent", broadcast_send_batches: { workspace_id: @workspace.id, broadcast_id: broadcast_ids }
      ).group("broadcast_send_batches.broadcast_id").count

      event_counts = Event.where(
        workspace: @workspace,
        content_type: "broadcast",
        content_id: broadcast_ids,
        event_type: %w[email_open email_click]
      ).group(:content_id, :event_type).count

      metrics = {}
      broadcast_ids.each do |broadcast_id|
        sent = sent_counts[broadcast_id].to_i
        open_count = event_counts[[broadcast_id, "email_open"]].to_i
        click_count = event_counts[[broadcast_id, "email_click"]].to_i
        metrics[broadcast_id] = {
          "sent_count" => sent,
          "open_rate" => sent.positive? ? (open_count.to_f / sent).round(4) : nil,
          "click_rate" => sent.positive? ? (click_count.to_f / sent).round(4) : nil
        }
      end
      metrics
    end

    def broadcast_audiences(broadcast_ids)
      return {} if broadcast_ids.empty?

      batches = BroadcastSendBatch.where(workspace: @workspace, broadcast_id: broadcast_ids)
        .where.not(status: "cancelled").order(created_at: :desc)
      latest_by_id = {}
      batches.each do |batch|
        latest_by_id[batch.broadcast_id] ||= batch
      end

      tag_ids = latest_by_id.values.filter_map do |batch|
        next unless batch.audience.is_a?(Hash) && batch.audience["type"] == "tag"
        batch.audience["id"]
      end
      segment_ids = latest_by_id.values.filter_map do |batch|
        next unless batch.audience.is_a?(Hash) && batch.audience["type"] == "segment"
        batch.audience["id"]
      end

      tags = @workspace.tags.where(id: tag_ids).pluck(:id, :name).to_h
      segments = @workspace.segments.where(id: segment_ids).pluck(:id, :name).to_h

      latest_by_id.each_with_object({}) do |(broadcast_id, batch), acc|
        audience = batch.audience.is_a?(Hash) ? batch.audience : {}
        type = audience["type"].to_s.presence || "all_active"
        identifier = audience["id"]
        label = audience["label"] || case type
                when "segment"
                  name = segments[identifier] || "Segment"
                  "Segment: #{name}"
                when "tag"
                  name = tags[identifier] || "Tag"
                  "Tag: #{name}"
                else
                  "All subscribers"
                end
        acc[broadcast_id] = { "type" => type, "id" => identifier, "label" => label }
      end
    end
  end
end
