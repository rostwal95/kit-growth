# frozen_string_literal: true

module Billing
  class SimulationService
    Result = Data.define(:response, :replayed)

    class Error < StandardError
      attr_reader :code, :status

      def initialize(code:, message:, status:)
        @code = code
        @status = status
        super(message)
      end
    end

    EVENTS_BY_OPERATION = {
      "preview" => %w[billing_plan_viewed],
      "upgrade" => %w[billing_upgrade_started billing_upgrade_completed]
    }.freeze

    def self.call(workspace:, operation:, plan_key:, idempotency_key:, at: Time.current)
      new(
        workspace: workspace,
        operation: operation,
        plan_key: plan_key,
        idempotency_key: idempotency_key,
        at: at
      ).call
    end

    def initialize(workspace:, operation:, plan_key:, idempotency_key:, at:)
      @workspace = workspace
      @operation = operation.to_s
      @plan_key = plan_key.to_s
      @idempotency_key = idempotency_key.to_s
      @at = at
    end

    def call
      raise_error("invalid_operation", "operation must be preview or upgrade", :unprocessable_content) unless EVENTS_BY_OPERATION.key?(@operation)
      raise_error("plan_required", "plan_key is required", :bad_request) if @plan_key.blank?
      raise_error("idempotency_key_required", "Idempotency-Key is required", :bad_request) if @idempotency_key.blank?

      result = nil
      ActiveRecord::Base.transaction do
        reservation = reserve
        result = resolve_existing(reservation)
        next if result

        event_ids = EVENTS_BY_OPERATION.fetch(@operation).map { |event_name| record_event!(event_name) }
        response = {
          "data" => {
            "operation" => @operation,
            "plan_key" => @plan_key,
            "status" => @operation == "upgrade" ? "completed" : "previewed",
            "simulated" => true,
            "external_requests" => false,
            "event_ids" => event_ids
          }
        }
        Idempotency::Coordinator.complete!(reservation, response: response)
        result = Result.new(response: response, replayed: false)
      end
      result
    end

    private

    def reserve
      fingerprint = Idempotency::Fingerprint.call(
        operation: "billing.#{@operation}",
        payload: { plan_key: @plan_key }
      )
      Idempotency::Coordinator.reserve!(
        workspace: @workspace,
        key: "billing:#{@idempotency_key}",
        fingerprint: fingerprint
      )
    end

    def resolve_existing(reservation)
      case reservation.status
      when :acquired then nil
      when :replay then Result.new(response: reservation.record.response, replayed: true)
      when :conflict then raise_error("idempotency_conflict", "Idempotency key was used for another billing simulation", :conflict)
      when :in_progress then raise_error("idempotency_in_progress", "Billing simulation is already in progress", :conflict)
      when :expired then raise_error("idempotency_key_expired", "Use a new idempotency key", :conflict)
      end
    end

    def record_event!(event_name)
      event_id = Measurement::EventId.deterministic("billing_simulation", @workspace.id, @operation, @idempotency_key, event_name)
      IngestEventJob.perform_now(
        event_id: event_id,
        workspace_id: @workspace.id,
        event_name: event_name,
        occurred_at: @at,
        source: "billing_simulation",
        subject_type: "workspace",
        subject_id: @workspace.id,
        properties: { plan_key: @plan_key, simulated: true, external_requests: false }
      )
      event_id
    end

    def raise_error(code, message, status)
      raise Error.new(code: code, message: message, status: status)
    end
  end
end
