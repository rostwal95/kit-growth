# frozen_string_literal: true

module V1
  class FormSubmissionsController < BaseController
    skip_before_action :authenticate_api_user!, :set_workspace, only: :create

    def create
      form = Form.published.find(params[:form_id])
      result = Captures::Submission.call(
        capture: form,
        params: submission_params,
        request: request
      )

      if result.success?
        render json: {
          data: {
            id: request.request_id,
            form_id: form.id
          }
        }, status: :accepted
      else
        response.headers["Retry-After"] = result.retry_after.to_s if result.retry_after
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
      params.permit(:email, :first_name, :last_name, :referrer, :website, utm: {}, custom_fields: {}, tag_ids: [])
    end
  end
end
