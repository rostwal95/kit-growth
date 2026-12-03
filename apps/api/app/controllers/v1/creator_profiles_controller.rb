# frozen_string_literal: true

module V1
  class CreatorProfilesController < BaseController
    PROFILE_FIELDS = [
      :displayName,
      :bio,
      :avatarUrl,
      { links: %i[id title url isEnabled] },
      { navigation: %i[showProducts showPosts showLinks showRecommendations] },
      {
        design: %i[
          accentColor backgroundColor textColor buttonTextColor headingFont
          headingWeight headingLineHeight bodyFont bodyWeight bodyLineHeight
        ]
      },
      { posts: %i[enabled featuredPost visibility] },
      { products: [:enabled, { products: %i[id name price isEnabled] }] },
      { recommendations: [:enabled, { creators: %i[id name bio avatarUrl isEnabled] }] },
      { signup: %i[sendConfirmationEmail redirectType redirectUrl autoConfirm] }
    ].freeze

    skip_before_action :authenticate_api_user!, :set_workspace, only: :public_show

    def show
      render json: { data: CreatorProfileSerializer.call(@workspace) }
    end

    def update
      payload = profile_payload
      if payload.blank?
        return render_error(code: "missing_parameter", message: "profile is required", status: :bad_request)
      end

      @workspace.profile = deep_merge_profile(@workspace.profile, payload)
      if @workspace.save
        render json: { data: CreatorProfileSerializer.call(@workspace) }
      else
        render_validation_errors(@workspace)
      end
    end

    def public_show
      handle = params[:handle].to_s.strip
      if handle.blank?
        return render_error(code: "missing_parameter", message: "handle is required", status: :bad_request)
      end

      workspace = Workspace.find_by(handle: handle)
      return render_error(code: "not_found", message: "Profile not found", status: :not_found) unless workspace

      IngestEventJob.perform_now(
        event_id: SecureRandom.uuid,
        workspace_id: workspace.id,
        event_name: "profile_view",
        content_type: "creator_profile",
        content_id: workspace.id,
        occurred_at: Time.current,
        source: "published_profile"
      )
      render json: { data: CreatorProfileSerializer.call(workspace, public_view: true) }
    end

    def reports
      range = date_range
      totals = {
        views: rollup_sum("profile_views", range),
        subscribers: rollup_sum("profile_subscribers", range)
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

    def profile_payload
      payload = params[:profile]
      return {} unless payload.is_a?(Hash) || payload.is_a?(ActionController::Parameters)

      raw_payload = payload.is_a?(ActionController::Parameters) ? payload.to_unsafe_h : payload
      ActionController::Parameters.new(raw_payload).permit(*PROFILE_FIELDS).to_h
    end

    def deep_merge_profile(existing, incoming)
      existing_hash = existing.is_a?(Hash) ? existing : {}
      incoming_hash = incoming.is_a?(Hash) ? incoming : {}
      existing_hash.deep_merge(incoming_hash)
    end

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
