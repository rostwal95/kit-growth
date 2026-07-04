# frozen_string_literal: true

module V1
  class SubscriberTagsController < BaseController
    before_action :set_subscriber

    def index
      tags = @subscriber.tags.order(:name)
      render json: { data: tags.map { |tag| TagSerializer.call(tag) } }
    end

    def create
      tag = find_or_create_tag
      return if performed?

      SubscriberTag.find_or_create_by!(subscriber: @subscriber, tag: tag)
      render json: { data: TagSerializer.call(tag) }, status: :created
    end

    def destroy
      tag = @subscriber.tags.find(params[:id])
      SubscriberTag.where(subscriber: @subscriber, tag: tag).delete_all
      head :no_content
    end

    private

    def set_subscriber
      @subscriber = @workspace.subscribers.find(params[:subscriber_id])
    end

    def find_or_create_tag
      tag_id = params[:tag_id]
      tag_name = params[:name].to_s.strip

      if tag_id.present?
        return @workspace.tags.find(tag_id)
      end

      if tag_name.empty?
        render_error(code: "missing_parameter", message: "tag_id or name is required", status: :bad_request)
        return nil
      end

      @workspace.tags.find_or_create_by!(name: tag_name)
    end
  end
end
