# frozen_string_literal: true

module KitApi
  class ResponseSchema
    RESOURCE_KEYS = {
      "forms" => %w[id name created_at type archived uid],
      "subscribers" => %w[id email_address state created_at fields],
      "broadcasts" => %w[id created_at subject public email_template subscriber_filter]
    }.freeze

    def self.validate_account!(payload)
      require_hash_keys!(payload, %w[user account], "account response")
      require_hash_keys!(payload.fetch("user"), %w[email], "account user")
      require_hash_keys!(payload.fetch("account"), %w[id name plan_type primary_email_address created_at timezone], "account")
      payload
    end

    def self.validate_collection!(resource:, payload:)
      require_hash_keys!(payload, [resource, "pagination"], "#{resource} response")
      records = payload.fetch(resource)
      raise SchemaError, "#{resource} must be an array" unless records.is_a?(Array)

      records.each { |record| require_hash_keys!(record, RESOURCE_KEYS.fetch(resource), resource.singularize) }
      require_hash_keys!(
        payload.fetch("pagination"),
        %w[has_previous_page has_next_page start_cursor end_cursor per_page],
        "pagination"
      )
      payload
    end

    def self.require_hash_keys!(value, keys, label)
      raise SchemaError, "#{label} must be an object" unless value.is_a?(Hash)

      missing = keys - value.keys
      raise SchemaError, "#{label} is missing #{missing.join(', ')}" if missing.any?
    end
    private_class_method :require_hash_keys!
  end
end
