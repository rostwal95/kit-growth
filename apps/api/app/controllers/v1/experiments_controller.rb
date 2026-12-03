# frozen_string_literal: true

module V1
  class ExperimentsController < BaseController
    before_action :require_platform_operator!, only: %i[update lifecycle]
    before_action :set_experiment, except: :index

    def index
      render json: { data: Experiment.order(:key).map { |experiment| experiment_payload(experiment) } }
    end

    def show
      render json: { data: experiment_payload(@experiment) }
    end

    def assignment
      result = Experiments::AssignmentService.call(experiment: @experiment, unit_id: @workspace.id)
      render json: { data: assignment_payload(result) }
    rescue ArgumentError => e
      render_error(code: "invalid_experiment_configuration", message: e.message, status: :unprocessable_content)
    end

    def exposure
      assignment = @experiment.experiment_assignments.find_by!(
        id: params.require(:assignment_id),
        unit_type: "workspace",
        unit_id: @workspace.id
      )
      result = Experiments::ExposureService.call(assignment: assignment)

      render json: {
        data: {
          assignment_id: assignment.id,
          recorded: result.recorded,
          active: result.active,
          reason: result.reason,
          exposed_at: result.assignment.exposed_at&.utc&.iso8601
        }
      }
    end

    def readout
      readout = Experiments::ReadoutService.generate!(experiment: @experiment)
      render json: { data: readout_payload(readout) }
    end

    def update
      if @experiment.update(experiment_params)
        render json: { data: experiment_payload(@experiment) }
      else
        render_validation_errors(@experiment)
      end
    end

    def lifecycle
      case params.require(:status)
      when "running" then @experiment.start!
      when "paused" then @experiment.pause!
      when "completed" then @experiment.complete!
      else
        return render_error(
          code: "invalid_experiment_status",
          message: "status must be running, paused, or completed",
          status: :unprocessable_content
        )
      end

      render json: { data: experiment_payload(@experiment.reload) }
    rescue Experiment::InvalidTransition => e
      render_error(code: "invalid_experiment_transition", message: e.message, status: :unprocessable_content)
    end

    private

    def set_experiment
      @experiment = Experiment.find_by!(key: params[:key])
    end

    def experiment_params
      params.permit(:allocation_version, :minimum_sample_size, :starts_at, :ends_at)
    end

    def experiment_payload(experiment)
      {
        id: experiment.id,
        key: experiment.key,
        name: experiment.name,
        hypothesis: experiment.hypothesis,
        status: experiment.status,
        unit_type: experiment.unit_type,
        allocation_version: experiment.allocation_version,
        minimum_sample_size: experiment.minimum_sample_size,
        feature_flag_key: experiment.feature_flag_key,
        metric_contract_key: experiment.metric_contract_key,
        eligibility_event_name: experiment.eligibility_event_name,
        conversion_event_name: experiment.conversion_event_name,
        attribution_window_hours: experiment.attribution_window_hours,
        starts_at: experiment.starts_at&.utc&.iso8601,
        ends_at: experiment.ends_at&.utc&.iso8601,
        variants: experiment.experiment_variants.order(:key).map do |variant|
          {
            id: variant.id,
            key: variant.key,
            name: variant.name,
            control: variant.control,
            allocation_weight: variant.allocation_weight,
            configuration: variant.configuration
          }
        end
      }
    end

    def assignment_payload(result)
      assignment = result.assignment
      variant = assignment&.experiment_variant
      {
        experiment: experiment_payload(@experiment),
        eligible: result.eligible,
        active: result.active,
        reason: result.reason,
        should_render_treatment: result.active && variant.present? && !variant.control,
        assignment: assignment && {
          id: assignment.id,
          unit_type: assignment.unit_type,
          unit_id: assignment.unit_id,
          allocation_version: assignment.allocation_version,
          assigned_at: assignment.assigned_at.utc.iso8601,
          eligible_at: assignment.eligible_at.utc.iso8601,
          exposed_at: assignment.exposed_at&.utc&.iso8601,
          variant: {
            id: variant.id,
            key: variant.key,
            name: variant.name,
            control: variant.control,
            configuration: variant.configuration
          }
        }
      }
    end

    def readout_payload(readout)
      {
        id: readout.id,
        experiment_key: @experiment.key,
        status: readout.status,
        window_start: readout.window_start.utc.iso8601,
        window_end: readout.window_end.utc.iso8601,
        generated_at: readout.generated_at.utc.iso8601,
        results: readout.results,
        limitations: readout.limitations
      }
    end
  end
end
