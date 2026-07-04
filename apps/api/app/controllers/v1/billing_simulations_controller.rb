# frozen_string_literal: true

module V1
  class BillingSimulationsController < BaseController
    rescue_from Billing::SimulationService::Error, with: :render_simulation_error

    def preview
      run("preview")
    end

    def upgrade
      run("upgrade")
    end

    private

    def run(operation)
      result = Billing::SimulationService.call(
        workspace: @workspace,
        operation: operation,
        plan_key: params[:plan_key],
        idempotency_key: request.headers["Idempotency-Key"]
      )
      response.set_header("X-Idempotent-Replay", result.replayed.to_s)
      render json: result.response
    end

    def render_simulation_error(error)
      render_error(code: error.code, message: error.message, status: error.status)
    end
  end
end
