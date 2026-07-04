# frozen_string_literal: true

module V1
  class KitController < BaseController
    rescue_from KitApi::Error, with: :render_kit_error
    rescue_from ArgumentError, with: :render_kit_argument_error

    def account
      render json: { data: client.account, meta: response_meta }
    end

    def forms
      render_collection(client.list_forms(**pagination_arguments))
    end

    def subscribers
      render_collection(client.list_subscribers(**pagination_arguments))
    end

    def broadcasts
      render_collection(client.list_broadcasts(**pagination_arguments))
    end

    def endpoints
      render json: {
        data: KitApi::EndpointInventory::ENDPOINTS,
        meta: {
          api_version: "v4",
          verified_on: KitApi::EndpointInventory::VERIFIED_ON,
          mode: kit_mode,
          external_requests: false
        }
      }
    end

    private

    def client
      @client ||= KitApi::Client.build(mode: kit_mode, simulate: params[:simulate])
    end

    def kit_mode
      ENV.fetch("KIT_API_MODE", "fixture")
    end

    def pagination_arguments
      {
        after: params[:after],
        before: params[:before],
        per_page: params[:per_page]
      }
    end

    def render_collection(payload)
      pagination = payload.fetch("pagination")
      records = payload.except("pagination").values.first
      render json: { data: records, pagination: pagination, meta: response_meta }
    end

    def response_meta
      {
        api_version: "v4",
        mode: kit_mode,
        simulated: kit_mode == "fixture",
        external_requests: false,
        attempts: client.last_attempt_count
      }
    end

    def render_kit_error(error)
      render json: {
        errors: error.errors,
        meta: response_meta.merge(retry_after: error.retry_after)
      }, status: error.status
    end

    def render_kit_argument_error(error)
      render json: { errors: [error.message], meta: response_meta }, status: :unprocessable_content
    end
  end
end
