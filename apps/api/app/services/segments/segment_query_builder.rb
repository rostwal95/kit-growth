# frozen_string_literal: true

module Segments
  class SegmentQueryBuilder
    TEXT_FIELDS = %w[email first_name last_name].freeze
    DATE_FIELDS = %w[created_at last_opened_at last_clicked_at].freeze

    def self.call(scope:, workspace:, rules:)
      new(scope: scope, workspace: workspace, rules: rules).call
    end

    def initialize(scope:, workspace:, rules:)
      @scope = scope
      @workspace = workspace
      @rules = normalize_rules(rules)
    end

    def call
      return @scope.none if @rules.blank?

      op = @rules[:op]
      children = @rules[:children]
      return @scope if children.empty?

      base_scope = @scope
      base_scope = base_scope.left_joins(:subscriber_tags) if children.any? { |rule| rule[:field] == "tag" }

      if op == "or"
        rule_scopes = children.filter_map { |rule| scope_for_rule(base_scope, rule) }
        return base_scope.none if rule_scopes.empty?

        rule_scopes.reduce { |memo, rel| memo.or(rel) }
      else
        children.reduce(base_scope) do |memo, rule|
          next memo unless (rule_scope = scope_for_rule(base_scope, rule))

          memo.merge(rule_scope)
        end
      end
    end

    private

    def normalize_rules(rules)
      raw = rules.is_a?(ActionController::Parameters) ? rules.to_unsafe_h : rules
      return nil unless raw.is_a?(Hash)

      {
        op: (raw["op"] || raw[:op] || "and").to_s.downcase == "or" ? "or" : "and",
        children: Array(raw["children"] || raw[:children]).map { |child| normalize_rule(child) }.compact
      }
    end

    def normalize_rule(rule)
      raw = rule.is_a?(ActionController::Parameters) ? rule.to_unsafe_h : rule
      return nil unless raw.is_a?(Hash)

      field = (raw["field"] || raw[:field]).to_s
      operator = (raw["op"] || raw["operator"] || raw[:op] || raw[:operator]).to_s
      value = raw["value"] || raw[:value]

      return nil if field.empty? || operator.empty?

      {
        field: field,
        operator: operator,
        value: value
      }
    end

    def scope_for_rule(base_scope, rule)
      subscribers = Subscriber.arel_table

      case rule[:field]
      when *TEXT_FIELDS
        apply_text_rule(base_scope, subscribers[rule[:field]], rule[:operator], rule[:value])
      when "status"
        apply_equality_rule(base_scope, subscribers[:status], rule[:value])
      when "tag"
        apply_tag_rule(base_scope, rule[:operator], rule[:value])
      when "location"
        location = Arel::Nodes::InfixOperation.new(
          "->>",
          subscribers[:custom_fields],
          Arel::Nodes.build_quoted("location")
        )
        apply_text_rule(base_scope, location, rule[:operator], rule[:value])
      when *DATE_FIELDS
        apply_date_rule(base_scope, subscribers[rule[:field]], rule[:operator], rule[:value])
      else
        nil
      end
    end

    def apply_text_rule(base_scope, column, operator, value)
      text = value.to_s.strip
      return nil if text.empty?

      escaped = ActiveRecord::Base.sanitize_sql_like(text)
      case operator
      when "contains"
        base_scope.where(column.matches("%#{escaped}%", nil, false))
      when "equals"
        base_scope.where(column.eq(text))
      when "starts_with"
        base_scope.where(column.matches("#{escaped}%", nil, false))
      when "ends_with"
        base_scope.where(column.matches("%#{escaped}", nil, false))
      else
        nil
      end
    end

    def apply_equality_rule(base_scope, column, value)
      text = value.to_s.strip
      return nil if text.empty?

      base_scope.where(column.eq(text))
    end

    def apply_date_rule(base_scope, column, operator, value)
      return nil if value.blank?

      timestamp = parse_time(value)
      return nil unless timestamp

      case operator
      when "gte"
        base_scope.where(column.gteq(timestamp))
      when "lte"
        base_scope.where(column.lteq(timestamp))
      when "equals"
        base_scope.where(column.eq(timestamp))
      else
        nil
      end
    end

    def parse_time(value)
      Time.zone.parse(value.to_s)
    rescue ArgumentError, TypeError
      nil
    end

    def apply_tag_rule(base_scope, operator, value)
      tag_ids = resolve_tag_ids(value)
      return nil if tag_ids.empty?

      case operator
      when "in", "equals", "contains"
        base_scope.where(subscriber_tags: { tag_id: tag_ids })
      else
        nil
      end
    end

    def resolve_tag_ids(value)
      list = Array(value).flat_map { |entry| entry.to_s.split(",") }
      normalized = list.map(&:strip).reject(&:empty?)
      return [] if normalized.empty?

      @workspace.tags.active
        .where("tags.id::text IN (?) OR LOWER(tags.name) IN (?)", normalized, normalized.map(&:downcase))
        .pluck(:id)
    end
  end
end
