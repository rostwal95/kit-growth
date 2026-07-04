# frozen_string_literal: true

module V1
  class BroadcastsController < BaseController
    before_action :set_broadcast, only: %i[show update destroy send_broadcast]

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
      render json: @broadcast
    end

    def create
      broadcast = @workspace.broadcasts.new(broadcast_params)

      if broadcast.save
        render json: broadcast, status: :created
      else
        render json: { errors: broadcast.errors }, status: :unprocessable_entity
      end
    end

    def update
      if @broadcast.update(broadcast_params)
        render json: @broadcast
      else
        render json: { errors: @broadcast.errors }, status: :unprocessable_entity
      end
    end

    def destroy
      @broadcast.destroy
      head :no_content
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
        audience: resolve_audience_payload
      )
      BroadcastSendBatchJob.perform_later(result.send_batch_id)
      response.set_header("X-Idempotent-Replay", result.replayed ? "true" : "false")
      render json: result.response, status: :accepted
    rescue Broadcasts::SendService::Error => e
      render_error(code: e.code, message: e.message, status: e.status)
    rescue ActiveRecord::RecordInvalid => e
      render_error(code: "validation_error", message: e.message, status: :unprocessable_content)
    end

    private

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
      audience = params[:audience] || params.dig(:send, :audience) || {}
      if audience.is_a?(ActionController::Parameters)
        audience = audience.to_unsafe_h
      end
      type = audience["type"] || audience[:type] || "all_active"
      value = audience["id"] || audience[:id]

      {
        "type" => type,
        "id" => value
      }.compact
    end

    def broadcast_metrics(broadcast_ids)
      return {} if broadcast_ids.empty?

      sent_counts = BroadcastSendBatch.where(broadcast_id: broadcast_ids).group(:broadcast_id).sum(:sent_count)
      total_counts = BroadcastSendBatch.where(broadcast_id: broadcast_ids).group(:broadcast_id).sum(:total_recipients)

      event_counts = Event.where(
        workspace: @workspace,
        content_type: "broadcast",
        content_id: broadcast_ids,
        event_type: %w[email_open email_click]
      ).group(:content_id, :event_type).count

      metrics = {}
      broadcast_ids.each do |broadcast_id|
        sent = sent_counts[broadcast_id].to_i
        total = total_counts[broadcast_id].to_i
        denominator = sent.positive? ? sent : total
        open_count = event_counts[[broadcast_id, "email_open"]].to_i
        click_count = event_counts[[broadcast_id, "email_click"]].to_i
        metrics[broadcast_id] = {
          "sent_count" => sent,
          "open_rate" => denominator.positive? ? (open_count.to_f / denominator).round(4) : nil,
          "click_rate" => denominator.positive? ? (click_count.to_f / denominator).round(4) : nil
        }
      end
      metrics
    end

    def broadcast_audiences(broadcast_ids)
      return {} if broadcast_ids.empty?

      batches = BroadcastSendBatch.where(broadcast_id: broadcast_ids).order(created_at: :desc)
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
        label = case type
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
