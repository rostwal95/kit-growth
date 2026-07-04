# frozen_string_literal: true

module Unsplash
  class SearchService
    DEFAULT_PER_PAGE = 12
    MAX_PER_PAGE = 50

    FIXTURES = [
      {
        id: "unsplash-001",
        url: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=600&q=80",
        alt: "Workspace notebook and coffee",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-002",
        url: "https://images.unsplash.com/photo-1455849318743-b2233052fcff?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1455849318743-b2233052fcff?auto=format&fit=crop&w=600&q=80",
        alt: "Open laptop on desk",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-003",
        url: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=600&q=80",
        alt: "Team discussion",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-004",
        url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=600&q=80",
        alt: "Desktop with code editor",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-005",
        url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80",
        alt: "Minimal workspace",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-006",
        url: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=600&q=80",
        alt: "Creative brainstorming",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-007",
        url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80",
        alt: "Workspace with notebook",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-008",
        url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80",
        alt: "Desk setup with headphones",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      },
      {
        id: "unsplash-009",
        url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1600&q=80",
        thumb_url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=80",
        alt: "Laptop and coffee",
        width: 1600,
        height: 1067,
        author: "Unsplash"
      }
    ].freeze

    def self.search(query:, page: 1, per_page: DEFAULT_PER_PAGE)
      normalized_page = page.to_i
      normalized_page = 1 if normalized_page < 1
      normalized_per_page = per_page.to_i
      normalized_per_page = DEFAULT_PER_PAGE if normalized_per_page < 1
      normalized_per_page = MAX_PER_PAGE if normalized_per_page > MAX_PER_PAGE

      start = (normalized_page - 1) * normalized_per_page
      results = FIXTURES.slice(start, normalized_per_page) || []

      {
        query: query,
        page: normalized_page,
        per_page: normalized_per_page,
        total: FIXTURES.length,
        total_pages: (FIXTURES.length.to_f / normalized_per_page).ceil,
        results: results
      }
    end
  end
end
