# frozen_string_literal: true

module Metrics
  class WelcomeSequenceHealthReport
    WINDOW = 24.hours
    def initialize(monitor, as_of: Time.current, form_id: monitor.form_id, sequence_id: monitor.sequence_id)
      @monitor = monitor
      @workflow = monitor.workflow
      @as_of = as_of
      @input_id = form_id
      @output_id = sequence_id
    end

    def call
      events = observations
      inputs, acknowledgements = events.partition { |type, _, _| type == @workflow.input_event.name }
      first_inputs = inputs.uniq { |_, subject, _| subject }
      acknowledgements = acknowledgements.group_by { |_, subject, _| subject }
      mature, pending = first_inputs.partition { |_, _, time| time <= @as_of - WINDOW }
      delays = mature.filter_map { |_, subject, time| acknowledgement_minutes(acknowledgements[subject], time) }

      {
        eligible_count: mature.length,
        enrolled_count: delays.length,
        pending_count: pending.length,
        enrollment_rate: mature.empty? ? nil : delays.length.fdiv(mature.length),
        median_minutes: median(delays),
        last_event_at: events.last&.last&.utc&.iso8601,
        as_of: @as_of.utc.iso8601
      }
    end

    private

    def observations
      pair_id = @workflow.pair_id(@monitor.connection_id, @input_id, @output_id)
      Event.where(
        workspace_id: @monitor.workspace_id,
        source: @workflow.source,
        event_type: [@workflow.input_event.name, @workflow.output_event.name],
        content_id: [
          @workflow.content_id(@monitor.connection_id, @workflow.input_event.resource, @input_id),
          @workflow.content_id(@monitor.connection_id, @workflow.output_event.resource, @output_id)
        ]
      ).where("occurred_at <= ? AND properties->>'monitored_pair_id' = ?", @as_of, pair_id)
        .order(:occurred_at).pluck(:event_type, :subject_id, :occurred_at)
    end

    def acknowledgement_minutes(events, input_at)
      acknowledged_at = events&.find { |_, _, time| (input_at..input_at + WINDOW).cover?(time) }&.last
      ((acknowledged_at - input_at) / 60.0).round(1) if acknowledged_at
    end

    def median(values)
      return if values.empty?

      sorted = values.sort
      middle = sorted.length / 2
      sorted.length.odd? ? sorted[middle] : ((sorted[middle - 1] + sorted[middle]) / 2.0).round(1)
    end
  end
end
