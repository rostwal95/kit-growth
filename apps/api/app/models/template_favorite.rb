# frozen_string_literal: true

class TemplateFavorite < ApplicationRecord
  belongs_to :workspace
  belongs_to :template
end
