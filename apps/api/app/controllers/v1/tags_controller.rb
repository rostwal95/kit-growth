# frozen_string_literal: true

module V1
  class TagsController < BaseController
    def index
      tags = @workspace.tags.active
        .left_joins(:subscriber_tags)
        .group("tags.id")
        .select("tags.*, COUNT(subscriber_tags.tag_id) AS subscribers_count")
        .order(:name)

      render json: { data: tags.map { |tag| TagSerializer.call(tag) } }
    end

    def create
      tag = @workspace.tags.new(tag_params)
      if tag.save
        render json: { data: TagSerializer.call(tag) }, status: :created
      else
        render_validation_errors(tag)
      end
    end

    def update
      tag = @workspace.tags.find(params[:id])
      if tag.update(tag_params)
        render json: { data: TagSerializer.call(tag) }
      else
        render_validation_errors(tag)
      end
    end

    def destroy
      tag = @workspace.tags.find(params[:id])
      tag.update!(discarded_at: Time.current)
      head :no_content
    end

    private

    def tag_params
      if params.key?(:tag)
        params.require(:tag).permit(:name, :color)
      else
        params.permit(:name, :color)
      end
    end
  end
end
