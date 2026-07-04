# frozen_string_literal: true

module V1
  class SegmentsController < BaseController
    before_action :set_segment, only: %i[show update destroy preview]

    def index
      segments = @workspace.segments.order(created_at: :desc)
      render json: { data: segments.map { |segment| SegmentSerializer.call(segment) } }
    end

    def show
      render json: { data: SegmentSerializer.call(@segment, include_rules: true) }
    end

    def create
      segment = @workspace.segments.new(segment_params)
      segment.estimated_count = estimated_count_for(segment.rules)

      if segment.save
        render json: { data: SegmentSerializer.call(segment, include_rules: true) }, status: :created
      else
        render_validation_errors(segment)
      end
    end

    def update
      rules = segment_params[:rules]
      rules ||= @segment.rules

      if @segment.update(segment_params.merge(estimated_count: estimated_count_for(rules)))
        render json: { data: SegmentSerializer.call(@segment, include_rules: true) }
      else
        render_validation_errors(@segment)
      end
    end

    def destroy
      @segment.destroy
      head :no_content
    end

    def preview
      rules = if @segment
        @segment.rules
      else
        rules_payload
      end

      if rules.blank?
        return render_error(code: "missing_parameter", message: "rules are required", status: :bad_request)
      end

      render json: { data: { estimated_count: estimated_count_for(rules) } }
    end

    private

    def set_segment
      @segment = @workspace.segments.find(params[:id]) if params[:id].present?
    rescue ActiveRecord::RecordNotFound
      render_error(code: "not_found", message: "Segment not found", status: :not_found)
    end

    def segment_params
      payload = params.key?(:segment) ? params.require(:segment) : params
      rules = payload[:rules]
      rules = rules.to_unsafe_h if rules.is_a?(ActionController::Parameters)
      {
        name: payload[:name],
        rules: rules
      }
    end

    def rules_payload
      payload = params[:rules] || params.dig(:segment, :rules)
      payload.is_a?(ActionController::Parameters) ? payload.to_unsafe_h : payload
    end

    def estimated_count_for(rules)
      return 0 if rules.blank?

      scope = Segments::SegmentQueryBuilder.call(
        scope: @workspace.subscribers,
        workspace: @workspace,
        rules: rules
      )
      scope.distinct.count
    end
  end
end
