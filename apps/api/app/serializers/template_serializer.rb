# frozen_string_literal: true

class TemplateSerializer
  def self.call(template, include_document: false)
    data = {
      id: template.id,
      workspace_id: template.workspace_id,
      type: template.type,
      category: template.category,
      name: template.name,
      thumbnail_url: template.thumbnail_url,
      created_at: template.created_at
    }
    data[:document] = template.document if include_document
    data
  end
end
