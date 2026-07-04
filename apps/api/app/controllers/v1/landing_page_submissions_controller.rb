# frozen_string_literal: true

module V1
  class LandingPageSubmissionsController < BaseController
    skip_before_action :authenticate_api_user!, :set_workspace, only: :create

    def create
      landing_page = LandingPage.find(params[:landing_page_id])
      @workspace = landing_page.workspace

      result = LandingPages::SubmissionService.call(
        landing_page: landing_page,
        params: submission_params,
        request: request
      )

      if result.success?
        render json: {
          data: {
            id: result.submission.id,
            landing_page_id: landing_page.id,
            subscriber_id: result.subscriber&.id,
            occurred_at: result.submission.occurred_at&.iso8601
          }
        }, status: :created
      else
        render json: {
          error: {
            code: "submission_failed",
            message: result.message,
            details: result.errors
          }
        }, status: result.status
      end
    end

    private

    def submission_params
      params.permit(:email, :first_name, :last_name, :occurred_at, :referrer, utm: {}, custom_fields: {}, tag_ids: [])
    end
  end
end
