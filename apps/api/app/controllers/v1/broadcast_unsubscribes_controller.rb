# frozen_string_literal: true

module V1
  class BroadcastUnsubscribesController < ApplicationController
    before_action :protect_unsubscribe_page

    def show
      token = request.query_parameters["token"]
      return invalid_link unless Tracking::BroadcastUnsubscribe.recipient_for(token)

      escaped_token = ERB::Util.html_escape(token)
      render html: <<~HTML.html_safe
        <!doctype html>
        <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Unsubscribe from broadcasts</title></head>
        <body><main><h1>Unsubscribe from broadcasts</h1>
        <form method="post" action="/v1/unsubscribe">
          <input type="hidden" name="token" value="#{escaped_token}">
          <button type="submit" name="confirm" value="yes">Unsubscribe</button>
        </form></main></body></html>
      HTML
    end

    def create
      return head :unsupported_media_type unless %w[application/x-www-form-urlencoded multipart/form-data].include?(request.media_type)

      fields = request.request_parameters
      one_click = fields["List-Unsubscribe"] == "One-Click"
      token = if one_click
        request.query_parameters["token"]
      elsif fields["confirm"] == "yes"
        fields["token"]
      end
      return invalid_link unless Tracking::BroadcastUnsubscribe.unsubscribe(token)
      return head :no_content if one_click

      render html: <<~HTML.html_safe
        <!doctype html><html lang="en"><head><meta charset="utf-8"><title>Unsubscribed</title></head>
        <body><main><h1>Unsubscribed</h1><p>You will no longer receive broadcasts from this workspace.</p></main></body></html>
      HTML
    end

    private

    def invalid_link
      render plain: "This unsubscribe link is invalid or expired.", status: :unprocessable_content
    end

    def protect_unsubscribe_page
      response.headers["Cache-Control"] = "private, no-store"
      response.headers["Referrer-Policy"] = "no-referrer"
      response.headers["Content-Security-Policy"] = "default-src 'none'; form-action 'self'; frame-ancestors 'none'"
    end
  end
end
