# frozen_string_literal: true

module V1
  class GrowContentController < BaseController
    MAX_RANGE_DAYS = 365

    def index
      type = normalized_type
      return if performed?

      range = resolve_range
      report = Grow::ContentReport.call(
        workspace: @workspace,
        type: type,
        start_date: range[:start_date],
        end_date: range[:end_date]
      )

      render json: { data: report }
    end

    private

    def normalized_type
      raw = params[:type].to_s.strip
      return nil if raw.empty?

      normalized = raw.downcase
      return normalized if %w[form landing_page].include?(normalized)

      render_error(code: "invalid_type", message: "type must be form or landing_page", status: :bad_request)
      nil
    end

    def resolve_range
      start_param = params[:start] || params[:from]
      end_param = params[:end] || params[:to]

      if start_param.present? && end_param.present?
        start_date = Date.iso8601(start_param)
        end_date = Date.iso8601(end_param)
        if end_date < start_date
          raise ActionController::ParameterMissing, "end must be on or after start"
        end
        return clamp_range(start_date, end_date)
      end

      range_days = parse_range_days(params[:range])
      end_date = Date.current
      start_date = end_date - (range_days - 1)
      clamp_range(start_date, end_date)
    rescue ArgumentError
      raise ActionController::ParameterMissing, "range dates are invalid"
    end

    def parse_range_days(value)
      raw = value.to_s.strip
      return Grow::ContentReport::DEFAULT_RANGE_DAYS if raw.empty?

      normalized = raw.delete_suffix("d")
      days = Integer(normalized, 10)
      days = 1 if days < 1
      days = MAX_RANGE_DAYS if days > MAX_RANGE_DAYS
      days
    rescue ArgumentError
      Grow::ContentReport::DEFAULT_RANGE_DAYS
    end

    def clamp_range(start_date, end_date)
      span = (end_date - start_date).to_i + 1
      return { start_date: start_date, end_date: end_date } if span <= MAX_RANGE_DAYS

      { start_date: end_date - (MAX_RANGE_DAYS - 1), end_date: end_date }
    end
  end
end
