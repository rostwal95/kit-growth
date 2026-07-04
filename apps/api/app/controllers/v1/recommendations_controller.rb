# frozen_string_literal: true

module V1
  class RecommendationsController < BaseController
    before_action :set_recommendation, only: %i[update destroy]

    def index
      range = resolve_range
      report = Recommendations::MetricsReport.call(
        workspace: @workspace,
        start_date: range[:start_date],
        end_date: range[:end_date]
      )

      recommendations = @workspace.recommendations.order(created_at: :desc)
      status = params[:status].to_s.strip
      recommendations = recommendations.where(status: status) if status.present?

      render json: {
        data: recommendations.map do |recommendation|
          metrics = report[:by_id][recommendation.id.to_s]
          RecommendationSerializer.call(
            recommendation,
            metrics: format_metrics(metrics)
          )
        end,
        meta: report[:totals]
      }
    end

    def create
      recommendation = @workspace.recommendations.new(recommendation_params)
      if recommendation.save
        render json: { data: RecommendationSerializer.call(recommendation) }, status: :created
      else
        render_validation_errors(recommendation)
      end
    end

    def update
      if @recommendation.update(recommendation_params)
        render json: { data: RecommendationSerializer.call(@recommendation) }
      else
        render_validation_errors(@recommendation)
      end
    end

    def destroy
      @recommendation.destroy
      head :no_content
    end

    private

    def set_recommendation
      @recommendation = @workspace.recommendations.find(params[:id])
    end

    def recommendation_params
      permitted = [:recommended_creator_name, :recommended_creator_url, :status]
      if params.key?(:recommendation)
        params.require(:recommendation).permit(permitted)
      else
        params.permit(permitted)
      end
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
        return { start_date: start_date, end_date: end_date }
      end

      end_date = Date.current
      start_date = end_date - 29
      { start_date: start_date, end_date: end_date }
    rescue ArgumentError
      raise ActionController::ParameterMissing, "range dates are invalid"
    end

    def format_metrics(metrics)
      metrics ||= { views: 0, subscribers: 0 }
      views = metrics[:views].to_i
      subscribers = metrics[:subscribers].to_i
      conversion_rate = views.positive? ? ((subscribers.to_f / views) * 100).round(2) : 0.0
      metrics.merge(conversion_rate: conversion_rate)
    end
  end
end
