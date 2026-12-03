# frozen_string_literal: true

module Broadcasts
  class RenderService
    BLOCKS = {
      "paragraph" => "p", "blockquote" => "blockquote", "bulletList" => "ul", "listItem" => "li"
    }.freeze
    MARKS = {
      "bold" => "strong", "italic" => "em", "strike" => "s", "underline" => "u", "code" => "code"
    }.freeze

    def self.call(content)
      new.render(content)
    end

    def self.footer(postal_address, unsubscribe_url: nil)
      return "" if postal_address.blank?

      lines = postal_address.lines.map { |line| ERB::Util.html_escape(line.strip) }.join("<br>")
      unsubscribe = unsubscribe_url ? %(<a href="#{ERB::Util.html_escape(unsubscribe_url)}">Unsubscribe</a>) : "Unsubscribe"
      %(<footer style="margin-top:32px;font-size:14px"><p>#{lines}</p><p>#{unsubscribe}</p></footer>)
    end

    def render(content)
      subject = escape(content["subject"])
      preview_text = escape(content["preview_text"])
      preheader = %(<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">#{preview_text}</span>) unless preview_text.empty?
      <<~HTML
        <!doctype html>
        <html lang="en">
          <head><meta charset="utf-8"><title>#{subject}</title></head>
          <body style="font-family:Arial,sans-serif;line-height:1.5">
            #{preheader}#{node(content["document"])}#{self.class.footer(content["postal_address"])}
          </body>
        </html>
      HTML
    end

    private

    def node(value, depth = 0)
      return "" unless value.is_a?(Hash) && depth < 32

      attrs = value["attrs"].is_a?(Hash) ? value["attrs"] : {}
      children = Array.wrap(value["content"]).map { |child| node(child, depth + 1) }.join
      type = value["type"]
      return wrap(BLOCKS.fetch(type), children) if BLOCKS.key?(type)

      case type
      when "text" then text(value)
      when "heading"
        level = (1..6).include?(attrs["level"]) ? attrs["level"].to_i : 2
        wrap("h#{level}", children)
      when "image" then image(attrs)
      when "orderedList"
        start = attrs["start"]
        start_attr = %( start="#{start}") if start.is_a?(Integer) && start.positive?
        "<ol#{start_attr}>#{children}</ol>"
      when "hardBreak" then "<br>"
      when "horizontalRule" then "<hr>"
      when "codeBlock" then wrap("pre", wrap("code", children))
      else children
      end
    end

    def text(value)
      Array.wrap(value["marks"]).reduce(escape(value["text"])) do |formatted, mark|
        next formatted unless mark.is_a?(Hash)
        type = mark["type"]
        return formatted if formatted.empty?
        if MARKS.key?(type)
          wrap(MARKS.fetch(type), formatted)
        elsif type == "link" && mark["attrs"].is_a?(Hash) && (href = safe_url(mark["attrs"]["href"], image: false))
          %(<a href="#{escape(href)}">#{formatted}</a>)
        else
          formatted
        end
      end
    end

    def image(attrs)
      src = safe_url(attrs["src"], image: true)
      return "" unless src

      %(<img src="#{escape(src)}" alt="#{escape(attrs["alt"])}" style="max-width:100%;height:auto">)
    end

    def safe_url(url, image:)
      return unless url.is_a?(String) && !url.match?(/[[:space:][:cntrl:]\\]/)
      return url if url.match?(%r{\Ahttps?://[^/]}i)
      return url if image && url.match?(%r{\Adata:image/(?:png|jpe?g|gif|webp);base64,[A-Za-z0-9+/]+={0,2}\z}i)
      return url if !image && url.match?(/\Amailto:[^?@]+@[^?@]+\z/i)
    end

    def wrap(tag, body)
      "<#{tag}>#{body}</#{tag}>"
    end

    def escape(value)
      ERB::Util.html_escape(value.to_s)
    end
  end
end
