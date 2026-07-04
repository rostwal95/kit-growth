# frozen_string_literal: true

require "base64"
require "json"

module KitApi
  class CursorPaginator
    DEFAULT_PER_PAGE = 2
    MAX_PER_PAGE = 1_000

    def self.call(items:, after: nil, before: nil, per_page: DEFAULT_PER_PAGE)
      new(items: items, after: after, before: before, per_page: per_page).call
    end

    def initialize(items:, after:, before:, per_page:)
      raise ArgumentError, "Use either after or before, not both" if after.present? && before.present?

      @items = items
      @per_page = Integer(per_page || DEFAULT_PER_PAGE)
      raise ArgumentError, "per_page must be between 1 and #{MAX_PER_PAGE}" unless @per_page.between?(1, MAX_PER_PAGE)

      @start = resolve_start(after: after, before: before)
    rescue ArgumentError => e
      raise e if e.message.start_with?("Use either", "per_page")

      raise ArgumentError, "Invalid cursor"
    rescue JSON::ParserError
      raise ArgumentError, "Invalid cursor"
    end

    def call
      page = @items.slice(@start, @per_page) || []
      finish = @start + page.length
      {
        items: page,
        pagination: {
          has_previous_page: @start.positive?,
          has_next_page: finish < @items.length,
          start_cursor: encode(@start),
          end_cursor: encode(finish),
          per_page: @per_page
        }
      }
    end

    private

    def resolve_start(after:, before:)
      return decode(after) if after.present?
      return [decode(before) - @per_page, 0].max if before.present?

      0
    end

    def encode(offset)
      Base64.urlsafe_encode64(JSON.generate([offset]), padding: false)
    end

    def decode(cursor)
      parsed = JSON.parse(Base64.urlsafe_decode64(cursor.to_s))
      offset = Integer(parsed.fetch(0))
      raise ArgumentError if offset.negative? || offset > @items.length

      offset
    end
  end
end
