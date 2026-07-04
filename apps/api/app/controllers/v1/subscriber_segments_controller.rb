# frozen_string_literal: true

module V1
  class SubscriberSegmentsController < BaseController
    before_action :set_subscriber

    def index
      segments = @workspace.segments.order(:name)
      scoped = @workspace.subscribers.where(id: @subscriber.id)
      render json: {
        data: segments.map { |segment| serialize_segment(segment, scoped) }
      }
    end

    private

    def set_subscriber
      @subscriber = @workspace.subscribers.find(params[:subscriber_id])
    end

    def serialize_segment(segment, scoped)
      {
        id: segment.id,
        name: segment.name,
        estimated_count: segment.estimated_count,
        member: member?(segment, scoped)
      }
    end

    def member?(segment, scoped)
      return false if segment.rules.blank?

      Segments::SegmentQueryBuilder
        .call(scope: scoped, workspace: @workspace, rules: segment.rules)
        .exists?
    rescue StandardError
      false
    end
  end
end
