# frozen_string_literal: true

module V1
  class SequencesController < BaseController
    before_action :set_sequence, only: %i[show update destroy]

    def index
      sequences = @workspace.sequences.order(created_at: :desc)
      render json: { data: sequences.map { |sequence| sequence_payload(sequence) } }
    end

    def show
      render json: { data: sequence_payload(@sequence, include_steps: true) }
    end

    def create
      sequence = @workspace.sequences.new(sequence_params)
      steps = sequence_steps_params

      Sequence.transaction do
        sequence.save!
        create_steps(sequence, steps)
      end

      render json: { data: sequence_payload(sequence, include_steps: true) }, status: :created
    rescue ActiveRecord::RecordInvalid => e
      render_validation_errors(e.record)
    end

    def update
      steps = sequence_steps_params

      Sequence.transaction do
        @sequence.update!(sequence_params)
        if steps
          @sequence.sequence_steps.delete_all
          create_steps(@sequence, steps)
        end
      end

      render json: { data: sequence_payload(@sequence, include_steps: true) }
    rescue ActiveRecord::RecordInvalid => e
      render_validation_errors(e.record)
    end

    def destroy
      @sequence.destroy
      head :no_content
    end

    private

    def set_sequence
      @sequence = @workspace.sequences.find(params[:id])
    end

    def sequence_params
      permitted = [:name, :status]
      if params.key?(:sequence)
        params.require(:sequence).permit(permitted)
      else
        params.permit(permitted)
      end
    end

    def sequence_steps_params
      steps = params[:steps] || params.dig(:sequence, :steps)
      return nil if steps.nil?

      Array(steps).map do |step|
        attrs = step.respond_to?(:to_unsafe_h) ? step.to_unsafe_h : step.to_h
        {
          position: attrs["position"] || attrs[:position],
          delay_days: attrs["delay_days"] || attrs[:delay_days] || 0,
          subject: attrs["subject"] || attrs[:subject],
          document: attrs["document"] || attrs[:document] || {}
        }
      end
    end

    def create_steps(sequence, steps)
      return if steps.blank?

      steps.each do |step|
        sequence.sequence_steps.create!(
          position: step[:position],
          delay_days: step[:delay_days],
          subject: step[:subject],
          document: step[:document],
          created_at: Time.current
        )
      end
    end

    def sequence_payload(sequence, include_steps: false)
      payload = {
        id: sequence.id,
        workspace_id: sequence.workspace_id,
        name: sequence.name,
        status: sequence.status,
        created_at: sequence.created_at
      }

      if include_steps
        payload[:steps] = sequence.sequence_steps.order(:position).map do |step|
          {
            id: step.id,
            position: step.position,
            delay_days: step.delay_days,
            subject: step.subject,
            document: step.document,
            created_at: step.created_at
          }
        end
      end

      payload
    end
  end
end
