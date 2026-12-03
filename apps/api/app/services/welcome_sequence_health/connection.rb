# frozen_string_literal: true

module WelcomeSequenceHealth
  class Connection
    PAGE_SIZE = 20
    ATTEMPT_LIMIT = 10
    RECEIPT_FIELDS = %i[id kind form_id sequence_id event_count duplicate_count attempt_count queue_age_ms
      processing_ms fixture_version fixture_sha256 parent_receipt_id repair_outcome evidence_digest reviewed_by_user_id
      repair_fixture_id lookup_trace review_duration_ms].freeze

    def initialize(workspace:, reviewer_id: nil, workflow_key: Manifest::WELCOME.key)
      @workspace = workspace
      @reviewer_id = reviewer_id
      @workflow = Manifest::WORKFLOWS.fetch(workflow_key)
    end

    def show(receipt_cursor: nil, include_operations: false)
      ensure_event_store!
      monitor = find_monitor
      return snapshot(nil, receipt_cursor: receipt_cursor, include_operations: include_operations) unless monitor

      # Fixture jobs hold an exclusive monitor lock while committing their events and attempts.
      monitor.with_lock("FOR SHARE") do
        snapshot(monitor, receipt_cursor: receipt_cursor, include_operations: include_operations)
      end
    end

    def command!(command:, receipt_cursor: nil, **options)
      ensure_event_store!
      if command == "connect"
        connect
        return show
      end

      monitor = find_monitor
      ensure_monitor!(monitor) unless monitor
      attempt = monitor.with_lock do
        ensure_monitor!(monitor)
        if receipt_cursor.present? && command == "replay"
          receipt_anchor(monitor.active_deliveries, receipt_cursor)
        end
        apply_command(monitor, command, **options)
      end

      DispatchPending.dispatch(attempt) if attempt
      show(receipt_cursor: (receipt_cursor if command == "replay"))
    end

    private

    def find_monitor
      WelcomeSequenceMonitor.find_by(workspace: @workspace, workflow_key: @workflow.key)
    end

    def ensure_event_store!
      return if EventStore.certified_for_experiments?

      raise Error.new("event_store_unavailable", "Welcome monitoring requires PostgreSQL", status: :service_unavailable)
    end

    def ensure_monitor!(monitor)
      return if monitor && monitor.status != "disconnected"

      raise Error.new("not_connected", "Connect the sample account first", status: :conflict)
    end

    def connect
      monitor = find_monitor || WelcomeSequenceMonitor.create_or_find_by!(workspace: @workspace, workflow_key: @workflow.key) do |record|
        record.assign_attributes(connection_id: SecureRandom.uuid, status: "connected")
      end

      monitor.with_lock do
        case monitor.status
        when "disconnected"
          monitor.update!(
            connection_id: SecureRandom.uuid, status: "connected", form_id: nil, sequence_id: nil, simulation_approved: false
          )
        when "expired"
          monitor.update!(status: "connected")
        end
      end
    end

    def apply_command(monitor, command, form_id: nil, sequence_id: nil, receipt_id: nil, request_id: nil,
      repair_receipt_id: nil, evidence_digest: nil, connection_id: nil, repair_fixture_id: nil, review_duration_ms: nil)
      validate_connection!(monitor, connection_id, required: %w[sample_signup approve_simulation].include?(command))
      case command
      when "pause"
        require_status!(monitor, %w[connected paused])
        monitor.update!(status: "paused")
        nil
      when "resume"
        require_status!(monitor, %w[connected paused])
        monitor.update!(status: "connected")
        nil
      when "expire"
        monitor.update!(status: "expired")
        nil
      when "disconnect"
        monitor.update!(status: "disconnected")
        nil
      when "configure"
        configure(monitor, form_id, sequence_id)
      when "sample_signup", "approve_simulation"
        check_sample!(monitor, form_id, sequence_id, request_id)
        if command == "approve_simulation" && repair_receipt_id.present?
          repair(monitor, repair_receipt_id, request_id, evidence_digest, repair_fixture_id, review_duration_ms)
        else
          simulate(monitor, command, request_id)
        end
      when "replay"
        replay(monitor, receipt_id, request_id)
      else
        raise Error.new("unknown_command", "Choose a supported welcome monitoring action", status: :bad_request)
      end
    end

    def validate_connection!(monitor, connection_id, required:)
      return if connection_id == monitor.connection_id || (!required && connection_id.nil?)

      raise Error.new("stale_connection", "The sample account has changed. Refresh before continuing.", status: :conflict)
    end

    def require_status!(monitor, allowed = ["connected"])
      return if allowed.include?(monitor.status)

      raise Error.new("connection_inactive", "Resume or reconnect the sample account first", status: :conflict)
    end

    def configure(monitor, form_id, sequence_id)
      require_status!(monitor)
      unless @workflow.sources.any? { |option| option[:id] == form_id.to_s } &&
          @workflow.destinations.any? { |option| option[:id] == sequence_id.to_s }
        raise Error.new("invalid_monitor", "Choose a sample #{@workflow.input_event.resource} and #{@workflow.output_event.resource}")
      end

      if monitor.form_id != form_id.to_s || monitor.sequence_id != sequence_id.to_s
        monitor.update!(form_id: form_id.to_s, sequence_id: sequence_id.to_s, simulation_approved: false)
      end

      request_id = Measurement::EventId.deterministic("welcome-baseline", monitor.connection_id, form_id.to_s, sequence_id.to_s)
      queue(monitor, "baseline", request_id)
    end

    def check_sample!(monitor, form_id, sequence_id, request_id)
      require_status!(monitor)
      unless monitor.form_id && monitor.sequence_id
        raise Error.new("monitor_required", "Choose a #{@workflow.input_event.resource} and #{@workflow.output_event.resource} before running a simulation",
          status: :conflict)
      end
      if form_id.to_s != monitor.form_id || sequence_id.to_s != monitor.sequence_id
        raise Error.new("stale_monitor", "This monitor changed. Review the selected pair before continuing.",
          status: :conflict)
      end
      validate_request_id!(request_id)
    end

    def validate_request_id!(request_id)
      if request_id.present? && !request_id.to_s.match?(Measurement::EventEnvelope::UUID_PATTERN)
        raise Error.new("invalid_request_id", "The request ID must be a UUID")
      end
    end

    def simulate(monitor, command, request_id)
      kind = command == "approve_simulation" ? "simulation" : "sample_signup"
      request_id = request_id.presence || SecureRandom.uuid
      existing = monitor.active_deliveries.find_by(request_id: request_id, kind: kind)
      if existing && (existing.form_id != monitor.form_id || existing.sequence_id != monitor.sequence_id)
        raise Error.new("request_conflict", "This request ID belongs to another form and sequence", status: :conflict)
      end
      return existing.attempts.pending.first if existing

      if command == "approve_simulation"
        unless @workflow.allows_future_routing
          raise Error.new("repair_target_required", "Choose a recorded purchase before reviewing a tag replay")
        end

        monitor.update!(simulation_approved: true)
        return queue(monitor, kind, request_id, reviewed_by_user_id: @reviewer_id, reviewed_at: Time.current)
      end

      queue(monitor, kind, request_id)
    end

    def repair(monitor, receipt_id, request_id, evidence_digest, fixture_id, review_duration_ms)
      unless review_duration_ms.nil? || (review_duration_ms.is_a?(Integer) && (0..86_400_000).cover?(review_duration_ms))
        raise Error.new("invalid_review_duration", "Review duration must be an integer between 0 and 86400000 milliseconds")
      end

      unless @reviewer_id && request_id.present? && evidence_digest.to_s.match?(/\A[0-9a-f]{64}\z/)
        raise Error.new("review_evidence_required", "This repair needs an authenticated reviewer, request ID and evidence digest")
      end

      original = monitor.active_deliveries.find_by(id: receipt_id)
      unless original && same_pair?(monitor, original) && repair_candidate?(original)
        raise Error.new("repair_target_unavailable", "Choose a processed sample delivery with a missing acknowledgement",
          status: :conflict)
      end

      default_fixture = @workflow.repair_fixture_ids.first
      fixture_id = fixture_id.presence || default_fixture
      unless @workflow.repair_fixture_ids.include?(fixture_id)
        raise Error.new("invalid_repair_fixture", "Choose a fixture for this workflow")
      end

      prior_request = monitor.active_deliveries.find_by(kind: "repair", request_id: request_id)
      if prior_request
        reviewer_matches = prior_request.reviewed_by_user_id.nil? || prior_request.reviewed_by_user_id == @reviewer_id
        same_fixture = (prior_request.repair_fixture_id || default_fixture) == fixture_id
        unless prior_request.parent_receipt_id == original.id && prior_request.evidence_digest == evidence_digest && reviewer_matches && same_fixture
          raise Error.new("repair_review_conflict", "This repair request already belongs to another review", status: :conflict)
        end
        return prior_request.attempts.pending.first
      end

      related = monitor.active_deliveries.where(parent_receipt_id: original.id)
      if recovered_repairs(related).exists? || related.exists?(status: "queued") || related.exists?(repair_fixture_id: fixture_id)
        raise Error.new("repair_already_reviewed", "This sample already has a recovery receipt. Replay that delivery to retry.",
          status: :conflict)
      end
      unless evidence_digest == RepairEvidence.digest
        raise Error.new("repair_evidence_changed", "The verified repair changed. Refresh the page before reviewing.",
          status: :conflict)
      end

      plan = RepairEvidence.fixture(fixture_id)
      queue(monitor, "repair", request_id, fixture_bodies: original.fixture_bodies, fixture_plan: plan,
        fixture_version: @workflow.repair_version, repair_fixture_id: fixture_id, parent_receipt_id: original.id,
        evidence_digest: evidence_digest, reviewed_by_user_id: @reviewer_id, reviewed_at: Time.current,
        review_duration_ms: review_duration_ms)
    end

    def replay(monitor, receipt_id, request_id)
      require_status!(monitor)
      validate_request_id!(request_id)
      receipt = monitor.active_deliveries.find_by(id: receipt_id)
      raise Error.new("receipt_not_found", "Delivery receipt was not found", status: :not_found) unless receipt

      prior = receipt.attempts.find_by(request_id: request_id) if request_id.present?
      return prior if prior

      queued = receipt.attempts.pending.first
      if queued&.expired?
        queued.finish!(status: "failed", error_code: "delivery_timed_out")
        receipt.reload
      elsif queued
        raise Error.new("delivery_in_progress", "This delivery is already queued. Wait for the current attempt to finish.",
          status: :conflict)
      end

      receipt.next_attempt!(operation: "replay", request_id: request_id)
    end

    def queue(monitor, kind, request_id, fixture_bodies: nil, fixture_version: @workflow.fixture_version, fixture_plan: nil, **links)
      existing = monitor.active_deliveries.find_by(kind: kind, request_id: request_id)
      return existing.attempts.pending.first if existing

      now = Time.current
      receipt = monitor.active_deliveries.build(id: SecureRandom.uuid, kind: kind, request_id: request_id,
        form_id: monitor.form_id, sequence_id: monitor.sequence_id, simulation_approved: monitor.simulation_approved,
        status: "queued", received_at: now, queued_at: now, fixture_version: fixture_version, fixture_plan: fixture_plan, **links)
      bodies = fixture_bodies || FixtureDelivery.new(receipt, workflow: @workflow).bodies
      receipt.update!(fixture_bodies: bodies, fixture_sha256: FixtureDelivery.digest(fixture_version, bodies, fixture_plan))
      receipt.next_attempt!(operation: "delivery")
    end

    def same_pair?(monitor, receipt)
      receipt.form_id == monitor.form_id && receipt.sequence_id == monitor.sequence_id
    end

    def repair_candidate?(receipt)
      receipt.kind == "sample_signup" && !receipt.simulation_approved? &&
        receipt.fixture_version == @workflow.fixture_version && receipt.attempts.where(status: "processed").exists?
    end

    def snapshot(monitor, receipt_cursor: nil, include_operations: false)
      active = monitor && monitor.status != "disconnected"
      configured = active && monitor.form_id.present?
      as_of = Time.current
      scope = monitor.active_deliveries if active
      receipt_anchor(scope, receipt_cursor) if !scope && receipt_cursor.present?
      receipts, next_cursor = scope ? receipt_page(scope, receipt_cursor) : [[], nil]
      data = {
        status: monitor&.status || "disconnected",
        connection_id: active ? monitor.connection_id : nil,
        forms: @workflow.sources,
        sequences: @workflow.destinations,
        monitor: configured ? monitor.slice(:form_id, :sequence_id, :simulation_approved) : nil,
        report: configured ? Metrics::WelcomeSequenceHealthReport.new(monitor, as_of: as_of).call : nil,
        receipts: scope ? serialize_receipts(monitor, scope, receipts, as_of) : [],
        next_receipt_cursor: next_cursor,
        pending_attempt_id: scope && pending_attempt_id(scope, as_of),
        latest_repair_outcome: configured ? latest_repair_outcome(monitor, scope) : nil
      }
      if include_operations
        pair = monitor.slice(:form_id, :sequence_id) if configured
        data[:operations] = OperationsReport.new(scope, pair: pair).call
      end
      data
    end

    def receipt_page(scope, cursor)
      page = scope.order(received_at: :desc, id: :desc)
      if cursor.present?
        anchor = receipt_anchor(scope, cursor)
        page = page.where("(received_at, id) < (?, ?)", anchor.received_at, anchor.id)
      end
      rows = page.select(*RECEIPT_FIELDS, :status, :simulation_approved, :received_at, :processed_at, :reviewed_at)
        .limit(PAGE_SIZE + 1).to_a
      receipts = rows.first(PAGE_SIZE)
      [receipts, (receipts.last.id if rows.size > PAGE_SIZE)]
    end

    def receipt_anchor(scope, cursor)
      if scope && cursor.is_a?(String) && cursor.match?(Measurement::EventEnvelope::UUID_PATTERN)
        anchor = scope.select(:id, :received_at).find_by(id: cursor)
        return anchor if anchor
      end

      raise Error.new("receipt_cursor_not_found", "Delivery history changed. Return to the newest deliveries.",
        status: :not_found)
    end

    def pending_attempt_id(scope, as_of)
      WelcomeSequenceDeliveryAttempt.pending.where(welcome_sequence_delivery_id: scope.select(:id))
        .where("queued_at > ?", as_of - WelcomeSequenceDeliveryAttempt::EXPIRY)
        .order(queued_at: :desc, id: :desc).pick(:id)
    end

    def latest_repair_outcome(monitor, scope)
      outcome, trace = scope.where(form_id: monitor.form_id, sequence_id: monitor.sequence_id, kind: "repair")
        .where.not(repair_outcome: nil).order(received_at: :desc, id: :desc).pick(:repair_outcome, :lookup_trace)
      outcome&.merge("lookup_trace" => trace)
    end

    def recovered_repairs(scope)
      scope.where.not(repair_outcome: nil).where("lookup_trace IS NULL OR lookup_trace->>'result' = 'recovered'")
    end

    def serialize_receipts(monitor, scope, receipts, as_of)
      ids = receipts.map(&:id)
      repaired_ids = recovered_repairs(scope.where(parent_receipt_id: ids)).pluck(:parent_receipt_id).to_set
      processed_ids = WelcomeSequenceDeliveryAttempt.where(welcome_sequence_delivery_id: ids, status: "processed")
        .distinct.pluck(:welcome_sequence_delivery_id).to_set
      attempts = recent_attempts(ids)

      receipts.map do |receipt|
        history = attempts.fetch(receipt.id, [])
        last = history.last
        repairable = same_pair?(monitor, receipt) && receipt.kind == "sample_signup" && !receipt.simulation_approved? &&
          receipt.fixture_version == @workflow.fixture_version && processed_ids.include?(receipt.id) && !repaired_ids.include?(receipt.id)
        receipt.slice(*RECEIPT_FIELDS).merge(
          status: visible_status(last, as_of),
          error_code: visible_error(last, as_of),
          repairable: repairable,
          received_at: receipt.received_at.utc.iso8601,
          processed_at: receipt.processed_at&.utc&.iso8601,
          reviewed_at: receipt.reviewed_at&.utc&.iso8601,
          attempts: history.map { |attempt| attempt_summary(attempt, as_of) }
        )
      end
    end

    def recent_attempts(ids)
      WelcomeSequenceDeliveryAttempt.joins(:welcome_sequence_delivery).where(welcome_sequence_delivery_id: ids)
        .where(<<~SQL.squish, ATTEMPT_LIMIT)
          welcome_sequence_delivery_attempts.number > welcome_sequence_deliveries.attempt_count
          + CASE WHEN welcome_sequence_deliveries.status = 'queued' THEN 1 ELSE 0 END - ?
        SQL
        .order(:number).group_by(&:welcome_sequence_delivery_id)
    end

    def attempt_summary(attempt, as_of)
      attempt.slice(:id, :number, :operation, :event_count, :duplicate_count, :queue_age_ms, :processing_ms).merge(
        status: visible_status(attempt, as_of), error_code: visible_error(attempt, as_of), queued_at: attempt.queued_at.utc.iso8601,
        expires_at: (attempt.queued_at + WelcomeSequenceDeliveryAttempt::EXPIRY).utc.iso8601,
        processed_at: attempt.processed_at&.utc&.iso8601
      )
    end

    def visible_status(attempt, as_of)
      attempt.expired?(as_of) ? "failed" : attempt.status
    end

    def visible_error(attempt, as_of)
      attempt.expired?(as_of) ? "delivery_timed_out" : attempt.error_code
    end
  end
end
