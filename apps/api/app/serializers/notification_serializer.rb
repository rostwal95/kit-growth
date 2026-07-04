# frozen_string_literal: true

class NotificationSerializer
  class << self
    def call(notification)
      {
        id: notification.id,
        workspace_id: notification.workspace_id,
        user_id: notification.user_id,
        kind: notification.kind,
        title: notification.title,
        body: notification.body,
        data: notification.data,
        read_at: notification.read_at&.iso8601,
        created_at: notification.created_at&.iso8601
      }
    end
  end
end
