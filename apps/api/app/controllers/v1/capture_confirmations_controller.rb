# frozen_string_literal: true

module V1
  class CaptureConfirmationsController < ApplicationController
    before_action :protect_confirmation_page

    def show
      token = ERB::Util.html_escape(params[:token].to_s)
      form = <<~HTML
        <form method="post" action="/v1/public/subscribers/confirm">
          <input type="hidden" name="token" value="#{token}">
          <button type="submit">Confirm subscription</button>
        </form>
      HTML
      render_confirmation("Confirm your subscription", content: form)
    end

    def create
      result = Captures::Consent.confirm(params[:token])
      case result.status
      when :confirmed
        destination = Captures::ThankYouDestination.call(result.capture)
        return redirect_to(destination, allow_other_host: true, status: :see_other) if destination

        render_confirmation("Subscription confirmed", content: "<p>Thanks for confirming your email address.</p>")
      when :already_confirmed
        render_confirmation("Subscription already confirmed", content: "<p>Your email address is already confirmed.</p>")
      else
        render_confirmation("Confirmation link unavailable",
          content: "<p>Return to the signup form to request a new confirmation email.</p>", status: :unprocessable_content)
      end
    end

    private

    def render_confirmation(title, content:, status: :ok)
      render html: <<~HTML.html_safe, status: status
        <!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>#{title}</title>
            <style nonce="#{@style_nonce}">
              body { margin: 0; padding: clamp(1rem, 5vw, 3rem); color: #171717;
                background: #fffdfa; font: 1rem/1.5 system-ui, sans-serif; }
              main { box-sizing: border-box; max-width: 36rem; margin: 2rem auto; padding: clamp(1rem, 5vw, 2rem);
                background: #fff; border: 1px solid #deded9; border-radius: .75rem; }
              h1 { margin: 0 0 1rem; line-height: 1.25; font-size: clamp(1.5rem, 6vw, 2rem); }
              button { min-height: 2.75rem; padding: .5rem 1rem; color: #fff; background: #00527d;
                border: 0; border-radius: .5rem; font: inherit; font-weight: 600; }
              button:focus-visible { outline: 2px solid #00527d; outline-offset: 3px; }
            </style>
          </head>
          <body><main><h1>#{title}</h1>#{content}</main></body>
        </html>
      HTML
    end

    def protect_confirmation_page
      @style_nonce = SecureRandom.base64(24)
      response.headers["Cache-Control"] = "no-store"
      response.headers["Referrer-Policy"] = "no-referrer"
      response.headers["Content-Security-Policy"] = "default-src 'none'; style-src 'nonce-#{@style_nonce}'; form-action 'self'; frame-ancestors 'none'"
    end
  end
end
