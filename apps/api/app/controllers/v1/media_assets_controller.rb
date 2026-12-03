# frozen_string_literal: true

module V1
  class MediaAssetsController < BaseController
    require "fileutils"
    require "securerandom"

    STORAGE_KEY_PATTERN = /\A[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}(?:\.[a-z0-9]{1,16})?\z/
    INLINE_IMAGE_TYPES = %w[image/avif image/gif image/jpeg image/png image/webp].freeze

    skip_before_action :authenticate_api_user!, :set_workspace, only: :file

    def index
      assets = @workspace.media_assets.order(created_at: :desc)
      kind = params[:kind].to_s.strip
      assets = assets.where(kind: kind) if kind.present?

      total = assets.count
      pagination = pagination_params
      assets = assets.limit(pagination[:limit]).offset(pagination[:offset])

      render json: {
        data: assets.map { |asset| MediaAssetSerializer.call(asset) },
        meta: {
          total: total,
          page: pagination[:page],
          per_page: pagination[:limit]
        }
      }
    end

    def show
      asset = @workspace.media_assets.find(params[:id])
      render json: { data: MediaAssetSerializer.call(asset) }
    end

    def create
      file = params[:file]
      url = params[:url]
      kind = params[:kind].to_s.strip

      if file.nil? && url.to_s.strip.empty?
        return render_error(code: "missing_parameter", message: "file or url is required", status: :bad_request)
      end

      asset_id = SecureRandom.uuid
      storage_key = nil
      resolved_url = url.to_s.strip
      meta = {}

      if file
        storage_key = store_file(file)
        resolved_url = "/v1/media_assets/#{asset_id}/file"
        meta = {
          filename: file.original_filename,
          content_type: file.content_type,
          size: file.size
        }
        kind = detect_kind(file.content_type) if kind.empty?
      end

      kind = "file" if kind.empty?

      asset = MediaAsset.create!(
        id: asset_id,
        workspace: @workspace,
        kind: kind,
        storage_key: storage_key,
        url: resolved_url,
        thumbnail_url: resolved_url,
        meta: meta,
        created_at: Time.current
      )

      render json: { data: MediaAssetSerializer.call(asset) }, status: :created
    rescue ActiveRecord::RecordInvalid => e
      render json: {
        error: {
          code: "validation_error",
          message: "Validation failed",
          details: e.record.errors
        }
      }, status: :unprocessable_content
    end

    def destroy
      asset = @workspace.media_assets.find(params[:id])
      delete_file(asset.storage_key)
      asset.destroy
      head :no_content
    end

    def file
      asset = MediaAsset.find(params[:id])
      if asset.storage_key.blank?
        return render_error(code: "not_found", message: "File not found", status: :not_found)
      end

      path = storage_path(asset.storage_key)
      return render_error(code: "not_found", message: "File not found", status: :not_found) unless path&.file?

      content_type = File.open(path, "rb") { |file| Marcel::MimeType.for(file) }
      response.headers["X-Content-Type-Options"] = "nosniff"
      inline = INLINE_IMAGE_TYPES.include?(content_type)
      send_file(path, disposition: inline ? "inline" : "attachment", type: inline ? content_type : "application/octet-stream")
    end

    private

    def storage_root
      Rails.root.join("storage", "media")
    end

    def storage_path(storage_key)
      key = storage_key.to_s
      return unless key.match?(STORAGE_KEY_PATTERN)

      storage_root.join(key)
    end

    def store_file(file)
      FileUtils.mkdir_p(storage_root)
      ext = File.extname(file.original_filename.to_s).downcase
      ext = "" unless ext.match?(/\A\.[a-z0-9]{1,16}\z/)
      key = "#{SecureRandom.uuid}#{ext}"
      path = storage_path(key)
      File.open(path, "wb") { |handle| handle.write(file.read) }
      key
    end

    def delete_file(storage_key)
      return if storage_key.blank?

      path = storage_path(storage_key)
      File.delete(path) if path&.file?
    end

    def detect_kind(content_type)
      return "image" if content_type.to_s.start_with?("image/")

      "file"
    end
  end
end
