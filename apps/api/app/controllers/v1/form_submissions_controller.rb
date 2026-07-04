# frozen_string_literal: true

module V1
  class FormSubmissionsController < BaseController
    skip_before_action :authenticate_api_user!, :set_workspace, only: :create

    def create
      form = Form.find(params[:form_id])
      @workspace = form.workspace

      result = Forms::SubmissionService.call(
        form: form,
        params: submission_params,
        request: request
      )

      if result.success?
        render json: {
          data: {
            id: result.submission.id,
            form_id: form.id,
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
