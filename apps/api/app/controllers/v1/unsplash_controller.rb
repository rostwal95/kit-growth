# frozen_string_literal: true

module V1
  class UnsplashController < BaseController
    def search
      query = params[:query].to_s.strip
      page = params[:page]
      per_page = params[:per_page] || params[:per]

      results = Unsplash::SearchService.search(
        query: query,
        page: page,
        per_page: per_page
      )

      render json: { data: results }
    end
  end
end
