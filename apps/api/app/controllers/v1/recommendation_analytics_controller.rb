# frozen_string_literal: true

module V1
  class RecommendationAnalyticsController < BaseController
    def index
      range = date_range
      totals = {
        recommending_me: rollup_sum("recommendation_recommending_me", range),
        views: rollup_sum("recommendation_views", range),
        subscribers: rollup_sum("recommendation_subscribers", range)
      }
      conversion_rate = totals[:views].positive? ? (totals[:subscribers].to_f / totals[:views]).round(4) : nil

      render json: {
        data: {
          range: {
            start: range[:start].iso8601,
            end: range[:end].iso8601,
            days: range[:days]
          },
          totals: totals,
          conversion_rate: conversion_rate
        }
      }
    end

    private

    def date_range
      start_date = parse_date(params[:start]) || (Date.current - 29)
      end_date = parse_date(params[:end]) || Date.current
      if end_date < start_date
        start_date, end_date = end_date, start_date
      end
      days = (end_date - start_date).to_i + 1
      { start: start_date, end: end_date, days: days }
    end

    def parse_date(value)
      return if value.blank?

      Date.parse(value.to_s)
    rescue ArgumentError
      nil
    end

    def rollup_sum(metric, range)
      DailyRollup.where(workspace: @workspace, metric: metric, day: range[:start]..range[:end]).sum(:value).to_i
    end
  end
end
