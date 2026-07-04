# frozen_string_literal: true

class FormSerializer
  class << self
    def call(form, include_document: false)
      data = {
        id: form.id,
        workspace_id: form.workspace_id,
        name: form.name,
        status: form.status,
        display_mode: form.display_mode,
        settings: form.settings,
        public_url: "/forms/#{form.id}",
        published_at: format_time(form.published_at),
        created_at: format_time(form.created_at),
        updated_at: format_time(form.updated_at)
      }

      data[:document] = form.document if include_document
      data
    end

    private

    def format_time(value)
      value&.iso8601
    end
  end
end
