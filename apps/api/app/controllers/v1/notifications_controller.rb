# frozen_string_literal: true

module V1
  class NotificationsController < BaseController
    before_action :set_user

    def index
      notifications = @workspace.notifications
        .where(user: @user)
        .order(created_at: :desc)
        .limit(50)

      render json: {
        data: notifications.map { |notification| NotificationSerializer.call(notification) }
      }
    end

    def update
      notification = @workspace.notifications.where(user: @user).find(params[:id])
      read_at = params[:read_at]
      read_at = Time.current if read_at == true || read_at.to_s == "true"
      read_at = nil if read_at == false || read_at.to_s == "false"

      if notification.update(read_at: read_at || notification.read_at || Time.current)
        render json: { data: NotificationSerializer.call(notification) }
      else
        render_validation_errors(notification)
      end
    end

    def clear
      @workspace.notifications.where(user: @user, read_at: nil).update_all(read_at: Time.current)
      head :no_content
    end

    private

    def set_user
      @user = @current_user
    end
  end
end
