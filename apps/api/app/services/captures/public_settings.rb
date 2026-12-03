# frozen_string_literal: true

module Captures
  class PublicSettings
    BLOCK_CONTENT = {
      "hero" => { "headline" => String, "subhead" => String },
      "text" => { "body" => String },
      "features" => { "items" => [{ "title" => String, "text" => String }] },
      "image" => { "url" => String, "alt" => String },
      "gallery" => {
        "images" => [{ "url" => String, "alt" => String, "caption" => String, "href" => String }],
        "layout" => String, "columns" => Numeric, "rounded" => String, "crop" => String
      },
      "form" => {
        "ctaLabel" => String,
        "fields" => [{
          "id" => String, "label" => String, "type" => String, "required" => :boolean,
          "placeholder" => String, "key" => String, "tagIds" => [String], "selection" => String,
          "tagOptions" => [{ "id" => String, "name" => String }]
        }]
      },
      "testimonials" => { "items" => [{ "quote" => String, "name" => String, "role" => String }] },
      "social" => { "heading" => String, "platforms" => [{ "label" => String, "url" => String }] },
      "links" => { "heading" => String, "items" => [{ "label" => String, "url" => String }] },
      "newsletter" => {
        "heading" => String, "items" => [{ "title" => String, "excerpt" => String, "date" => String, "url" => String }]
      },
      "instagram" => { "heading" => String, "images" => [{ "url" => String, "alt" => String, "href" => String }] }
    }.freeze

    RENDERING_SETTINGS = {
      "general" => { "successAction" => String, "successMessage" => String, "redirectUrl" => String },
      "styles" => {
        "headingFont" => String, "bodyFont" => String, "backgroundColor" => String, "backgroundAlpha" => Numeric,
        "backgroundImageUrl" => String, "backgroundImageSize" => String, "backgroundImagePosition" => String,
        "cardColor" => String
      },
      "seo" => { "title" => String, "description" => String, "image" => String },
      "advanced" => { "returnVisitorBehavior" => String, "returnVisitorMessage" => String },
      "incentive" => {
        "button" => { "text" => String, "backgroundColor" => String, "textColor" => String,
          "size" => String, "radius" => String, "width" => String }
      },
      "editor" => {
        "blocks" => [String], "thankYouBlocks" => [String], "content" => BLOCK_CONTENT, "thankYouContent" => BLOCK_CONTENT
      }
    }.freeze

    def self.call(settings)
      project(settings, RENDERING_SETTINGS) || {}
    end

    def self.project(value, shape)
      case shape
      when Hash
        return unless value.is_a?(Hash)

        shape.each_with_object({}) do |(key, rule), result|
          item = project(value[key], rule)
          result[key] = item unless item.nil?
        end
      when Array
        value.filter_map { |item| project(item, shape.first) } if value.is_a?(Array)
      when :boolean
        value if value == true || value == false
      else
        value if value.is_a?(shape)
      end
    end
    private_class_method :project
  end
end
