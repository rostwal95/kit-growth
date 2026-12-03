# frozen_string_literal: true

class SubscriberSerializer
  class << self
    def call(subscriber)
      {
        id: subscriber.id,
        workspace_id: subscriber.workspace_id,
        email: subscriber.email,
        first_name: subscriber.first_name,
        last_name: subscriber.last_name,
        name: display_name(subscriber),
        status: subscriber.status,
        signup_source: subscriber.signup_source,
        utm: subscriber.utm,
        custom_fields: subscriber.custom_fields,
        last_opened_at: format_time(subscriber.last_opened_at),
        last_clicked_at: format_time(subscriber.last_clicked_at),
        unsubscribed_at: format_time(subscriber.unsubscribed_at),
        bounced_at: format_time(subscriber.bounced_at),
        created_at: format_time(subscriber.created_at),
        updated_at: format_time(subscriber.updated_at)
      }
    end

    private

    def display_name(subscriber)
      full = [subscriber.first_name, subscriber.last_name].compact.join(" ").strip
      return full if full.present?

      nil
    end

    def format_time(value)
      value&.iso8601
    end
  end
end
