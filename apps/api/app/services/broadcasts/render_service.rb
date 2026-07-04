# frozen_string_literal: true

module Broadcasts
  class RenderService
    require "erb"

    def self.call(broadcast)
      document = broadcast.document || {}
      title = broadcast.subject.to_s.strip
      body = document.is_a?(Hash) ? document.to_json : document.to_s

      <<~HTML
        <!doctype html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>#{ERB::Util.html_escape(title)}</title>
          </head>
          <body>
            <h1>#{ERB::Util.html_escape(title.presence || "Broadcast")}</h1>
            <pre style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap;">#{ERB::Util.html_escape(body)}</pre>
          </body>
        </html>
      HTML
    end
  end
end
